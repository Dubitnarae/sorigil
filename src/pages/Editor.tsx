// Phase 3 콘텐츠 편집기: 리더가 YAML 을 고치고 → 검사·미리보기 → 파일로 내보낸다. 저장소 반영은 사람이 한다.
// 이 기능을 뺄 때는 이 파일, App.tsx 라우트 한 줄, Home.tsx 메뉴 한 줄만 지우면 된다.
import { load } from 'js-yaml'
import { useState } from 'react'
import { checkContent } from '../content/check'
import { files } from '../content/load'
import { channelsSchema, checklistSchema, troubleSchema } from '../content/schema'
import { download, getSetting } from '../store'

const names = Object.keys(files)
  .filter((f) => f === 'channels.yaml' || f.startsWith('checklists/') || f.startsWith('troubles/'))
  .sort()
const draftKey = (f: string) => `sorigil.draft:${f}`
const btn = 'min-h-12 rounded-lg bg-zinc-800 px-4'

function Preview({ file, text }: { file: string; text: string }) {
  let data: unknown
  try {
    data = load(text)
  } catch {
    return null // 문법 오류는 검사 결과에 나온다
  }
  if (file.startsWith('checklists/')) {
    const r = checklistSchema.safeParse(data)
    if (!r.success) return null
    return (
      <div className="space-y-2">
        <h3 className="text-lg font-bold">{r.data.title}</h3>
        {r.data.sections.map((s) => (
          <div key={s.title}>
            <p className="font-semibold text-zinc-300">{s.title}</p>
            <ul className="list-disc pl-5">
              {s.items.map((it) => (
                <li key={it.id}>
                  {it.critical && <b className="mr-1 text-red-400">필수</b>}
                  {it.text}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    )
  }
  if (file.startsWith('troubles/')) {
    const r = troubleSchema.safeParse(data)
    if (!r.success) return null
    return (
      <div className="space-y-2">
        <h3 className="text-lg font-bold">{r.data.title}</h3>
        <ol className="list-decimal space-y-1 pl-5">
          {Object.entries(r.data.nodes).map(([id, n]) => (
            <li key={id}>
              <span className="text-zinc-500">{id}</span> {n.ask ?? n.do}
              <span className="block text-sm text-zinc-400">
                →{' '}
                {n.options
                  .map(
                    (o) => `${o.label}(${o.next ?? (o.end === 'solved' ? '해결' : '리더 연락')})`,
                  )
                  .join(', ')}
              </span>
            </li>
          ))}
        </ol>
      </div>
    )
  }
  const r = channelsSchema.safeParse(data)
  if (!r.success) return null
  return (
    <ul className="space-y-1">
      {r.data.map((c) => (
        <li key={c.ch}>
          <b className="text-amber-400">{c.ch}번</b> {c.name}
        </li>
      ))}
    </ul>
  )
}

export default function Editor() {
  const [open, setOpen] = useState(() => !getSetting('pin'))
  const [file, setFile] = useState(names[0])
  const [text, setText] = useState(
    () => localStorage.getItem(draftKey(names[0])) ?? files[names[0]],
  )

  if (!open)
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-bold">콘텐츠 편집</h1>
        <p className="text-zinc-400">리더용 화면이에요. 관리자 PIN을 넣어 주세요(실수 방지용).</p>
        <button
          type="button"
          onClick={() =>
            prompt('관리자 PIN 4자리') === getSetting('pin')
              ? setOpen(true)
              : alert('PIN이 맞지 않아요.')
          }
          className={`${btn} w-full bg-amber-500 font-bold text-zinc-950`}
        >
          PIN 넣기
        </button>
      </section>
    )

  const changed = text !== files[file]
  const { errors } = checkContent({ ...files, [file]: text }, () => true) // 사진은 저장소에서 다시 검사한다
  const pickFile = (f: string) => {
    setFile(f)
    setText(localStorage.getItem(draftKey(f)) ?? files[f])
  }
  const edit = (t: string) => {
    setText(t)
    if (t === files[file]) localStorage.removeItem(draftKey(file))
    else localStorage.setItem(draftKey(file), t)
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">콘텐츠 편집</h1>
      <select
        aria-label="고칠 파일"
        value={file}
        onChange={(e) => pickFile(e.target.value)}
        className={`${btn} w-full`}
      >
        {names.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>
      <p className="text-sm text-zinc-400">
        글자만 고치고 들여쓰기(앞 칸)와 콜론(:)은 그대로 두세요. 고친 내용은 이 기기에 임시
        저장돼요.
      </p>
      <textarea
        aria-label="YAML 내용"
        value={text}
        onChange={(e) => edit(e.target.value)}
        spellCheck={false}
        rows={16}
        className="block w-full rounded-lg bg-zinc-900 p-3 font-mono text-sm leading-relaxed"
      />

      <div
        role="status"
        className={`rounded-xl p-4 ${errors.length ? 'bg-red-950' : 'bg-emerald-950'}`}
      >
        {errors.length ? (
          <>
            <p className="font-bold">고칠 곳 {errors.length}개</p>
            <ul className="list-disc pl-5">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="font-bold">검사 통과{changed ? '' : ' (아직 고친 곳 없음)'}</p>
        )}
      </div>

      <div className="rounded-xl bg-zinc-900 p-4">
        <p className="mb-2 text-sm font-semibold text-amber-400">미리보기</p>
        <Preview file={file} text={text} />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => edit(files[file])}
          disabled={!changed}
          className={`${btn} disabled:opacity-40`}
        >
          처음대로
        </button>
        <button
          type="button"
          disabled={!changed || errors.length > 0}
          onClick={() => download(file.split('/').pop()!, text, 'text/yaml')}
          className={`${btn} bg-amber-500 font-bold text-zinc-950 disabled:opacity-40`}
        >
          YAML 내보내기
        </button>
      </div>
      <p className="text-sm text-zinc-400">
        내보낸 파일을 앱 관리자에게 보내거나, GitHub 저장소의 content/{file} 자리에 올리면 검사 뒤
        몇 분 안에 모든 기기에 반영돼요.
      </p>
    </section>
  )
}
