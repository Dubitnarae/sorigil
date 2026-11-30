import { HashRouter, Navigate, Route, Routes } from 'react-router'
import FontSizeButton from './components/FontSizeButton'
import TabBar from './components/TabBar'
import UpdatePrompt from './components/UpdatePrompt'
import Checklist from './pages/Checklist'
import EarTraining from './pages/EarTraining' // Phase 3
import Editor from './pages/Editor' // Phase 3
import EqMap from './pages/EqMap'
import Gear from './pages/Gear'
import Glossary from './pages/Glossary'
import Home from './pages/Home'
import Live from './pages/Live' // Phase 4
import Records from './pages/Records'
import Settings from './pages/Settings'
import Trouble from './pages/Trouble'

export default function App() {
  return (
    <HashRouter>
      <header className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-950/95">
        <div className="mx-auto flex min-h-14 max-w-3xl items-center justify-between px-4">
          <span className="text-lg font-bold">소리길</span>
          <FontSizeButton />
        </div>
      </header>
      {/* 하단 탭에 가리지 않게 아래 여백 */}
      <main className="mx-auto max-w-3xl px-4 pt-4 pb-28">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/check" element={<Checklist />} />
          <Route path="/trouble" element={<Trouble />} />
          <Route path="/trouble/:id" element={<Trouble />} />
          <Route path="/gear" element={<Gear />} />
          <Route path="/eq" element={<EqMap />} />
          <Route path="/glossary" element={<Glossary />} />
          <Route path="/records" element={<Records />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/editor" element={<Editor />} />
          <Route path="/ear" element={<EarTraining />} />
          <Route path="/live" element={<Live />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <UpdatePrompt />
      <TabBar />
    </HashRouter>
  )
}
