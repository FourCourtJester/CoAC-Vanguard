export function App() {
  const logo = `${import.meta.env.BASE_URL}favicon.svg`

  return (
    <div className="app">
      <header className="app-header">
        <a className="app-title" href={import.meta.env.BASE_URL}>
          <img className="app-logo" src={logo} alt="" />
          <span>
            Vanguard<span className="app-title-rest"> Raid Planner</span>
          </span>
        </a>
        <nav className="app-nav" aria-label="Pages">
          <a href={import.meta.env.BASE_URL} aria-current="page">
            Planner
          </a>
        </nav>
      </header>
      <main className="app-main">
        <h1>Vanguard</h1>
        <p>A raid planner for Conquest of AzerothCore. Under construction.</p>
      </main>
    </div>
  )
}
