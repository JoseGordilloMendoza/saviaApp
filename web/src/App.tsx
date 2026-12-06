import { Button } from '@/components/ui/button'

function App() {
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center gap-4 p-8">
      <h1 className="text-4xl font-semibold text-bosque">SAVIA</h1>
      <p className="text-secundario">Gestión nutricional. El portal está en construcción.</p>
      <div>
        <Button>Ingresar</Button>
      </div>
    </main>
  )
}

export default App
