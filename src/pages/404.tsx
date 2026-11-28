import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { routsNameMain } from '@/constants/routsName'

function FourOhFour() {
  return (
    <section className="flex min-h-screen w-full items-center justify-center bg-baseBgLight px-6 dark:bg-baseBgDark">
      <div className="mx-auto flex max-w-sm flex-col items-center gap-3 text-center">
        <p className="text-7xl font-extrabold tracking-tight text-primary-200">
          404
        </p>
        <h1 className="text-2xl font-bold text-dark dark:text-light">
          Esta página não existe
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          O endereço pode estar errado ou a página pode ter sido removida.
        </p>
        <Link to={routsNameMain.home} className="mt-3">
          <Button>Voltar ao início</Button>
        </Link>
      </div>
    </section>
  )
}

export default FourOhFour
