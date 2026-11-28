import { useEffect } from 'react'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import { InputFloatingLabel } from '../../components/input/InputFloatingLabel'
import { Mail, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAdminStore } from '../../stores/userStore'
import { showToast } from '../../utils/toasts'
import { useAdminsActions } from '@/viewModels/AdminViewModel'
import { useAuthViewModel } from '@/viewModels/AuthViewModel'
import type { AdminEntity } from '@/core/entities/Admin'
import { mapFirebaseError } from '@/helpers/mapFirebaseError'
import { AppError } from '@/domain/errors/AppError'
import { auditService } from '@/observability/audit'

const loginUserSchema = z.object({
  email: z.string().nonempty('Indique o e-mail.').toLowerCase().trim(),

  password: z
    .string()
    .min(6, 'A palavra-passe tem de ter, no mínimo, 6 caracteres.')
    .trim()
    .refine(value => value, {
      message: 'Indique a palavra-passe.'
    })
})

type loginUserType = z.infer<typeof loginUserSchema>

export function Login() {
  const { addAdmin } = useAdminStore()

  const { fetchAdminByEmail, updateAdmin } = useAdminsActions()
  const { login, isLoggingIn, loginError } = useAuthViewModel()

  const {
    control,
    handleSubmit,
    formState: { errors }
  } = useForm<loginUserType>({
    resolver: zodResolver(loginUserSchema)
  })

  async function handleLogin(dataForm: loginUserType) {
    try {
      const authRes = await login({
        email: dataForm.email,
        password: dataForm.password
      })

      if (authRes.user.uid) {
        // Força a renovação do token antes de ler o Firestore.
        //
        // As Security Rules decidem pelo papel que vem numa custom claim
        // (`request.auth.token.role`). Uma claim gravada pelo servidor só
        // entra no token na renovação seguinte — que pode demorar até uma
        // hora. Sem este `true`, um admin acabado de promover, ou com uma
        // sessão anterior em cache, é recusado pelas regras e o ecrã
        // dizia-lhe que não existia.
        const token = await authRes.user.getIdTokenResult(true)

        // Diagnóstico: se as regras recusarem, a primeira pergunta é sempre
        // "o token trazia o papel?". Sem isto, a resposta era um palpite —
        // e num build de produção o `console.info` abaixo nem aparece, por
        // isso o que importa vai também na mensagem do erro.
        console.info('[login] claims no token:', {
          uid: authRes.user.uid,
          aud: token.claims.aud,
          role: token.claims.role ?? '(ausente)',
          app_id: token.claims.app_id ?? '(ausente)',
          emitido: token.issuedAtTime
        })

        if (!token.claims.role) {
          // The technical detail (uid, project, claims) is in the console.info
          // above; the admin only needs to know what to do.
          throw new AppError(
            'permission-denied',
            'A sua conta ainda não tem acesso atribuído. Fale com a Direcção.'
          )
        }

        // permission-denied is thrown (caught below, shown by
        // mapFirebaseError); null means the admin document does not exist.
        const adminData: AdminEntity | null = await fetchAdminByEmail(
          authRes.user.email ?? dataForm.email
        )

        if (adminData) {
          // Actualiza o firebase_uid se não existir
          if (!adminData.firebase_uid && adminData.id) {
            try {
              await updateAdmin.mutateAsync({
                id: adminData.id,
                admin: { firebase_uid: authRes.user.uid }
              })
              adminData.firebase_uid = authRes.user.uid
            } catch (updateErr) {
              console.error(
                'Erro ao atualizar firebase_uid do admin:',
                updateErr
              )
            }
          }

          addAdmin(adminData)

          // Initialize audit service with admin data
          auditService.setAdmin(adminData)
          auditService.initialize()
          await auditService.logLogin(true, dataForm.email)

          showToast('success', 'Sessão iniciada.')
        } else {
          await auditService.logLogin(
            false,
            dataForm.email,
            'Dados do administrador não encontrados'
          )
          showToast('error', 'Dados do administrador não encontrados.')
        }
      }
    } catch (err: any) {
      await auditService.logLogin(
        false,
        dataForm.email,
        err?.message || 'Erro desconhecido'
      )
      // Sem isto o erro morria na consola e o ecrã ficava parado, sem dizer
      // nada — que é pior do que uma mensagem errada.
      showToast('error', mapFirebaseError(err))
      console.error(err)
    }
  }

  useEffect(() => {
    if (loginError) {
      // O erro inteiro, não `.message`: o `mapFirebaseError` precisa do
      // `code` para traduzir, e um `AppError` já traz a mensagem pronta.
      showToast('error', mapFirebaseError(loginError))
    }
  }, [loginError])

  // const handleCreateAdmin = async () => {
  //   const adminData: Omit<AdminEntity, 'id'> = {
  //     name: 'Admin',
  //     email: 'admin1@gmail.com',
  //     entity_code: 'KDT002',
  //     photo: 'https://i.pravatar.cc/150?img=2',
  //     phone: '+244 923 456 789',
  //     status: 'active',
  //     role: 'manager',
  //     permissions: [
  //       { value: 'manage_users', label: 'Gerenciar Usuários' },
  //       {
  //         value: 'assign_roles_permissions',
  //         label: 'Atribuir Funções e Permissões'
  //       }
  //     ]
  //   }

  //   try {
  //     const admin = await createAdmin.mutateAsync(adminData)
  //     console.log('Admin criado:', admin)
  //   } catch (err) {
  //     console.error(err)
  //   }
  // }

  return (
    <>
      <div className="relative w-screen h-screen flex flex-row justify-center items-center gap-0 bg-white dark:bg-baseBgDark">

        <div className="font-[sans-serif]">
          <div className="min-h-screen flex fle-col items-center justify-center py-6 md:py-0 px-4 md:px-0">
            <div className="w-full flex flex-col md:flex-row justify-center items-center gap-10">
              {/* Form */}
              <div className="w-full md:w-1/2 xl:px-20 lg:px-8 md:px-4 h-full flex flex-col justify-center items-center ">
                <div className="w-full relative p-8 h-auto dark:text-light bg-white dark:bg-dark rounded-2xl flex flex-col justify-center items-start gap-5 shadow-lg">
                  {/* Logo */}
                  <div className="max-w-[18rem] ">
                    <img
                      src="/logo/logo.png"
                      alt="Logo Kandengue Atrevido"
                      className="w-full max-w-[14rem] min-w-[6rem]"
                    />
                  </div>

                  <h1 className="text-3xl font-bold max-w-s-520:text-3xl max-w-s-900:text-4xl">
                    Bem-vindo de volta
                  </h1>

                  <p className="relative py-2 text-[0.85rem] text-start font-normal max-w-md max-w-s-420:text-base">
                    Introduza o e-mail e a palavra-passe para entrar no painel.
                  </p>

                  <form
                    onSubmit={handleSubmit(handleLogin)}
                    className="relative w-full flex flex-col justify-center items-start gap-5 "
                  >
                    <InputFloatingLabel
                      type="email"
                      label="E-mail"
                      name="email"
                      control={control}
                      error={errors.email}
                      icon={Mail}
                      id="emailId"
                    />

                    <InputFloatingLabel
                      type="password"
                      label="Palavra-passe"
                      name="password"
                      control={control}
                      id="passId"
                      icon={Lock}
                      error={errors.password}
                    />

                    <Button
                      type="submit"
                      loading={isLoggingIn}
                      className="w-full"
                    >
                      Entrar
                    </Button>
                  </form>
                </div>
              </div>

              {/* Image */}
              <div className="w-1/2  h-screen hidden md:block bg-gray-100 dark:bg-baseBgDark">
                <img
                  src="/illustration/login_cover.png"
                  className="w-full h-full max-md:w-4/5 mx-auto block object-cover"
                  alt=""
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
