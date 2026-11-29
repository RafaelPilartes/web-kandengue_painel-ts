// constants/dash.tsx
import {
  LayoutDashboard,
  Users,
  Truck,
  ClipboardList,
  CreditCard,
  BarChart2,
  Settings,
  ShieldCheck,
  Map,
  CarFront,
  FileCheck,
  Wallet,
  FileInput,
  Trophy,
  Tag,
  Banknote,
  Calculator,
  CloudRain,
  AlertTriangle,
  SlidersHorizontal,
  Building2,
  KanbanSquare,
  FolderKanban,
  CalendarDays,
  BarChart3,
  Megaphone
} from 'lucide-react'
import { routsNameMain } from './routsName'

const dashItem = [
  {
    label: 'Início',
    icon: <LayoutDashboard size={16} />,
    to: routsNameMain.dashboard,
    notification: 0,
    accordion: false
  },
  {
    label: 'Trabalho',
    icon: <KanbanSquare size={16} />,
    to: '/',
    subMenus: [
      {
        label: 'Tarefas',
        icon: <KanbanSquare size={16} />,
        to: routsNameMain.work.tasks,
        notification: 0
      },
      {
        label: 'Projectos',
        icon: <FolderKanban size={16} />,
        to: routsNameMain.work.projects,
        notification: 0
      },
      {
        label: 'Calendário',
        icon: <CalendarDays size={16} />,
        to: routsNameMain.work.calendar,
        notification: 0
      },
      {
        label: 'Relatórios',
        icon: <BarChart3 size={16} />,
        to: routsNameMain.work.reports,
        notification: 0
      }
    ],
    notification: 0,
    accordion: true
  },
  {
    label: 'Utilizadores',
    icon: <Users size={16} />,
    to: '/',
    subMenus: [
      {
        label: 'Passageiros',
        icon: <Users size={16} />,
        to: routsNameMain.users.passengers.index,
        notification: 0
      },
      {
        label: 'Motoristas',
        icon: <Truck size={16} />,
        to: routsNameMain.users.drivers.index,
        notification: 0
      },
      {
        label: 'Administradores',
        icon: <ShieldCheck size={16} />,
        to: routsNameMain.users.admins.index,
        notification: 0
      },
      {
        label: 'Departamentos',
        icon: <Building2 size={16} />,
        to: routsNameMain.departments.index,
        notification: 0
      },
      {
        label: 'Candidaturas',
        icon: <FileInput size={16} />,
        to: routsNameMain.users.applications.index,
        notification: 0
      },
      {
        label: 'Validação de viaturas',
        icon: <CarFront size={16} />,
        to: routsNameMain.vehicles.index,
        notification: 0
      },
      {
        label: 'Documentos por validar',
        icon: <FileCheck size={16} />,
        to: routsNameMain.documents.index,
        notification: 0
      }
    ],
    notification: 0,
    accordion: true
  },
  {
    label: 'Corridas',
    icon: <CarFront size={16} />,
    to: '/',
    subMenus: [
      {
        label: 'Corridas',
        icon: <ClipboardList size={16} />,
        to: routsNameMain.rides.index,
        notification: 0
      },
      {
        label: 'Tempo real',
        icon: <Map size={16} />,
        to: routsNameMain.rides.realtime,
        notification: 0
      },
      {
        label: 'Revisão de tarifas',
        icon: <Calculator size={16} />,
        to: routsNameMain.rides.fareReview,
        notification: 0
      }
    ],
    notification: 0,
    accordion: true
  },
  {
    label: 'Financeiro',
    icon: <CreditCard size={16} />,
    to: '/',
    subMenus: [
      // {
      //   label: 'Visão Geral Financeira',
      //   icon: <LayoutDashboard size={16} />,
      //   to: routsNameMain.finance.index,
      //   notification: 0
      // },
      {
        label: 'Carteiras',
        icon: <Wallet size={16} />,
        to: routsNameMain.finance.wallet,
        notification: 0
      },
      {
        label: 'Carregamentos',
        icon: <CreditCard size={16} />,
        to: routsNameMain.finance.walletTopupRequest,
        notification: 0
      },
      {
        label: 'Saldos abaixo do mínimo',
        icon: <AlertTriangle size={16} />,
        to: routsNameMain.finance.balances,
        notification: 0
      },
      {
        label: 'Missões',
        icon: <Trophy size={16} />,
        to: routsNameMain.missions.index,
        notification: 0
      },
      {
        label: 'Relatórios financeiros',
        icon: <BarChart2 size={16} />,
        to: routsNameMain.finance.reports.index,
        notification: 0
      },
      /*
       * This was the top-level "Métricas" link until 2026-10-31. It moved in
       * here rather than being renamed to "Financeiro": a "Financeiro" group
       * already existed, and the rename would have put two of them side by
       * side at the top. The screen is rides and revenue over time — a report —
       * and it belongs next to the other one.
       *
       * The label is the one the page's own breadcrumb already used; the route
       * and the `view_metrics` permission did not change, so nothing needs a
       * redirect.
       */
      {
        label: 'Relatórios de corridas',
        icon: <BarChart2 size={16} />,
        to: routsNameMain.metrics.index,
        notification: 0
      }
    ],
    notification: 0,
    accordion: true
  },
  {
    label: 'Promoções',
    icon: <Tag size={16} />,
    to: '/',
    subMenus: [
      {
        label: 'Códigos promocionais',
        icon: <Tag size={16} />,
        to: routsNameMain.promotions.index,
        notification: 0
      },
      {
        label: 'Publicidade',
        icon: <Megaphone size={16} />,
        to: routsNameMain.ads.index,
        notification: 0
      },
      {
        label: 'Saques de referência',
        icon: <Banknote size={16} />,
        to: routsNameMain.referral.withdrawals.index,
        notification: 0
      }
    ],
    notification: 0,
    accordion: true
  },
  {
    label: 'Preços',
    icon: <Calculator size={16} />,
    to: '/',
    subMenus: [
      {
        label: 'Perfis de preço',
        icon: <Calculator size={16} />,
        to: routsNameMain.pricing.profiles,
        notification: 0
      },
      {
        label: 'Chuva manual',
        icon: <CloudRain size={16} />,
        to: routsNameMain.pricing.weather,
        notification: 0
      },
      {
        label: 'Simulador de tarifas',
        icon: <Calculator size={16} />,
        to: routsNameMain.pricing.simulator,
        notification: 0
      },
      {
        label: 'Regras de acréscimo',
        icon: <SlidersHorizontal size={16} />,
        to: routsNameMain.pricing.rules,
        notification: 0
      }
    ],
    notification: 0,
    accordion: true
  },
  {
    label: 'Notificações',
    icon: <ClipboardList size={16} />,
    to: routsNameMain.notifications.index,
    notification: 0,
    accordion: false
  },

  {
    label: 'Configurações',
    icon: <Settings size={16} />,
    to: routsNameMain.settings.index,
    notification: 0,
    accordion: false
  }
]

export default dashItem
