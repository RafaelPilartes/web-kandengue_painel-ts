import { useEffect, useState } from "react";
import {
  useParams,
  // useNavigate
} from "react-router-dom";

import { Avatar } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Mail,
  MapPin,
  Phone,
  User,
  FileText,
  Car,
  Map,
  Eye,
} from "lucide-react";
import { useApplicationsActions } from "@/viewModels/ApplicationViewModel";
import type { ApplicationInterface } from "@/interfaces/IApplication";
import { formatDateTimeFromFirestore } from "@/utils/date";
import { DetailPage } from "@/components/ui/detail-page";
import { Panel } from "@/components/ui/panel";
import { StatusBadge } from "@/components/ui/status-badge";
import { STATUS } from "@/constants/statusLabels";
import { routsNameMain } from "@/constants/routsName";
import { getGenderLabel } from "@/utils/gettersLabels";
import type { GenderType } from "@/types/enum";

export function ApplicationViewPage() {
  const { applicationId } = useParams<{ applicationId: string }>();
  // const navigate = useNavigate()

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const { fetchApplicationById } = useApplicationsActions();

  // Data
  const [rowDataApplication, setRowDataApplication] =
    useState<ApplicationInterface | null>(null);

  useEffect(() => {
    if (!applicationId) {
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    setLoadError(false);

    fetchApplicationById(applicationId)
      .then((dataApplication) => {
        if (cancelled) return;
        if (!dataApplication) console.error("Application not found");
        else setRowDataApplication(dataApplication);
      })
      .catch((error) => {
        console.error("Failed to load the application:", error);
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // `fetchApplicationById` is recreated on every render; the id is the real input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicationId, reloadKey]);

  const app = rowDataApplication;
  const fullName = app ? `${app.first_name} ${app.last_name}` : "Candidato";
  const applicationDate = app
    ? formatDateTimeFromFirestore(app.created_at as any).date
    : undefined;

  return (
    <DetailPage
      title={fullName}
      backTo={routsNameMain.users.applications.index}
      backLabel="Candidaturas"
      breadcrumbs={[
        { label: "Utilizadores" },
        { label: "Candidaturas", to: routsNameMain.users.applications.index },
        { label: fullName },
      ]}
      status={app && <StatusBadge domain="application" value={app.status} />}
      meta={
        app && (
          <>
            Candidatura de {applicationDate}
            {app.entity_code && ` · Código ${app.entity_code}`}
          </>
        )
      }
      loading={isLoading}
      loadingLabel="A carregar os dados do candidato…"
      error={
        loadError ? { onRetry: () => setReloadKey((k) => k + 1) } : undefined
      }
      notFound={!isLoading && !app}
      notFoundTitle="Candidato não encontrado"
    >
      {app && (
        <>
          <Panel>
            <div className="flex flex-wrap items-center gap-4">
              <Avatar
                src={app.photo}
                fallback={app.first_name
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")}
                alt={fullName}
                size="xl"
              />
              <div className="flex flex-col gap-2 text-sm text-gray-600 dark:text-gray-300">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="inline-flex items-center gap-2">
                    <Mail size={16} aria-hidden="true" /> {app.email}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <Phone size={16} aria-hidden="true" /> {app.phone}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <MapPin size={16} aria-hidden="true" /> {app.province}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <User size={16} aria-hidden="true" />{" "}
                    {getGenderLabel(app.gender as GenderType)}
                  </span>
                </div>
                {app.type_candidacy && STATUS.applicationType[app.type_candidacy] && (
                  <StatusBadge
                    domain="applicationType"
                    value={app.type_candidacy}
                  />
                )}
              </div>
            </div>
          </Panel>

          {/* Main Content */}
          <div className="w-full">
            <Tabs defaultValue="personal">
              <TabsList>
                <TabsTrigger value="personal">
                  <div className="flex flex-row gap-2">
                    <User size={16} />
                    Informações pessoais
                  </div>
                </TabsTrigger>
                <TabsTrigger value="documents">
                  <div className="flex flex-row gap-2">
                    <FileText size={16} />
                    Documentação
                  </div>
                </TabsTrigger>
                <TabsTrigger value="vehicle">
                  <div className="flex flex-row gap-2">
                    <Car size={16} />
                    Veículo
                  </div>
                </TabsTrigger>
                <TabsTrigger value="areas">
                  <div className="flex flex-row gap-2">
                    <Map size={16} />
                    Áreas de actuação
                  </div>
                </TabsTrigger>
              </TabsList>

              {/* Informações pessoais */}
              <TabsContent value="personal">
                <div className="rounded-md bg-light p-6 dark:bg-dark">
                  <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-white">
                    Dados pessoais
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                        Nome completo
                      </label>
                      <p className="mt-1 text-gray-800 dark:text-white">
                        {rowDataApplication.first_name}{" "}
                        {rowDataApplication.last_name}
                      </p>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                        Género
                      </label>
                      <p className="mt-1 text-gray-800 dark:text-white">
                        {getGenderLabel(
                          rowDataApplication.gender as GenderType,
                        )}
                      </p>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                        E-mail
                      </label>
                      <p className="mt-1 text-gray-800 dark:text-white">
                        {rowDataApplication.email}
                      </p>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                        Telefone
                      </label>
                      <p className="mt-1 text-gray-800 dark:text-white">
                        {rowDataApplication.phone}
                      </p>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                        Província
                      </label>
                      <p className="mt-1 text-gray-800 dark:text-white">
                        {rowDataApplication.province}
                      </p>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-500 dark:text-gray-400">
                        Tipo de candidatura
                      </label>
                      <p className="mt-1 text-gray-800 dark:text-white">
                        <StatusBadge
                          domain="applicationType"
                          value={rowDataApplication.type_candidacy}
                        />
                      </p>
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Documentação */}
              <TabsContent value="documents">
                <div className="rounded-md bg-light p-6 dark:bg-dark">
                  <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-white">
                    Documentos
                  </h3>

                  {/* Bilhete de Identidade */}
                  <div className="mb-6">
                    <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-3">
                      Bilhete de Identidade
                    </h4>

                    {rowDataApplication.identity_card && (
                      <div className="mb-3">
                        <div className="flex items-center gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
                          <FileText size={24} className="text-primary-600" />
                          <div className="flex-1">
                            <p className="font-medium text-gray-800 dark:text-white">
                              Bilhete do candidato
                            </p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              Clique para ver ou descarregar
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() =>
                                window.open(
                                  rowDataApplication.identity_card,
                                  "_blank",
                                )
                              }
                              className="px-4 py-2 text-sm bg-primary-50 text-primary-700 hover:bg-primary-100 rounded-lg flex items-center gap-2"
                            >
                              <Eye size={16} />
                              Visualizar
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {rowDataApplication.identities_card && (
                      <div>
                        <div className="flex flex-col">
                          {rowDataApplication.identities_card.map(
                            (image, index) => (
                              <div key={index} className="mb-3">
                                <div className="flex items-center gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
                                  <FileText
                                    size={24}
                                    className="text-primary-600"
                                  />
                                  <div className="flex-1">
                                    <p className="font-medium text-gray-800 dark:text-white">
                                      Bilhete do candidato {index + 1}
                                    </p>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                      Clique para ver ou descarregar
                                    </p>
                                  </div>
                                  <div className="flex gap-2">
                                    <button
                                      onClick={() =>
                                        window.open(image, "_blank")
                                      }
                                      className="px-4 py-2 text-sm bg-primary-50 text-primary-700 hover:bg-primary-100 rounded-lg flex items-center gap-2"
                                    >
                                      <Eye size={16} />
                                      Visualizar
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ),
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Curriculum Vitae */}
                  {rowDataApplication.curriculum && (
                    <div>
                      <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-3">
                        Curriculum Vitae
                      </h4>
                      <div className="flex items-center gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
                        <FileText size={24} className="text-primary-600" />
                        <div className="flex-1">
                          <p className="font-medium text-gray-800 dark:text-white">
                            Curriculum do Candidato
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            Clique para ver ou descarregar
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() =>
                              window.open(
                                rowDataApplication.curriculum,
                                "_blank",
                              )
                            }
                            className="px-4 py-2 text-sm bg-primary-50 text-primary-700 hover:bg-primary-100 rounded-lg flex items-center gap-2"
                          >
                            <Eye size={16} />
                            Visualizar
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* Veículo */}
              <TabsContent value="vehicle">
                <div className="rounded-md bg-light p-6 dark:bg-dark">
                  <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-white">
                    Informações do veículo
                  </h3>

                  {/* Documento do Veículo */}
                  {rowDataApplication.vehicle_Doc && (
                    <div className="mb-6">
                      <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-3">
                        Documento do Veículo
                      </h4>
                      <div className="flex items-center gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
                        <FileText size={24} className="text-primary-600" />
                        <div className="flex-1">
                          <p className="font-medium text-gray-800 dark:text-white">
                            Documentação do Veículo
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() =>
                              window.open(
                                rowDataApplication.vehicle_Doc,
                                "_blank",
                              )
                            }
                            className="px-4 py-2 text-sm bg-primary-50 text-primary-700 hover:bg-primary-100 rounded-lg flex items-center gap-2"
                          >
                            <Eye size={16} />
                            Visualizar
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Fotos do Veículo */}
                  {rowDataApplication.vehicle_photos &&
                    rowDataApplication.vehicle_photos.length > 0 && (
                      <div className="mb-6">
                        <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-3">
                          Fotos do Veículo
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                          {rowDataApplication.vehicle_photos.map(
                            (photo, index) => (
                              <div key={index} className="relative group">
                                <img
                                  src={photo}
                                  alt={`Veículo ${index + 1}`}
                                  className="w-full h-48 object-cover rounded-lg border border-gray-200 dark:border-gray-700"
                                />
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
                                  <button
                                    onClick={() => window.open(photo, "_blank")}
                                    className="p-2 bg-white rounded-full hover:bg-gray-100"
                                  >
                                    <Eye size={20} color="red" />
                                  </button>
                                </div>
                              </div>
                            ),
                          )}
                        </div>
                      </div>
                    )}

                  {/* Documentos do Veículo */}
                  {rowDataApplication.vehicle_docs &&
                    rowDataApplication.vehicle_docs.length > 0 && (
                      <div>
                        <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-3">
                          Outros Documentos do Veículo
                        </h4>
                        <div className="space-y-3">
                          {rowDataApplication.vehicle_docs.map((doc, index) => (
                            <div
                              key={index}
                              className="flex items-center justify-between p-3 border border-gray-200 dark:border-gray-700 rounded-lg"
                            >
                              <div className="flex items-center gap-3">
                                <FileText size={20} className="text-gray-500" />
                                <span className="text-gray-700 dark:text-gray-300">
                                  Documento {index + 1}
                                </span>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => window.open(doc, "_blank")}
                                  className="p-2 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
                                >
                                  <Eye size={18} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              </TabsContent>

              {/* Áreas de actuação */}
              <TabsContent value="areas">
                <div className="rounded-md bg-light p-6 dark:bg-dark">
                  <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-white">
                    Áreas de Candidatura
                  </h3>

                  {rowDataApplication.application_areas ? (
                    <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                      <p className="text-gray-800 dark:text-white whitespace-pre-wrap">
                        {rowDataApplication.application_areas}
                      </p>
                    </div>
                  ) : (
                    <p className="text-gray-500 dark:text-gray-400 text-center py-8">
                      Nenhuma área de actuação especificada
                    </p>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </>
      )}
    </DetailPage>
  );
}
