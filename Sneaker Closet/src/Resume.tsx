import { useRef } from 'react'
import { profile } from './profile'
// Made from resume/resume.pdf by npm run resume.
import resume from './resume.json'
import './resume.css'

const [first, ...others] = resume.pages
export const paperShape = { aspectRatio: first.width / first.height }

// Pinned to the board, a small print of the first page.
export function Print() {
  return <img className="page-print" src={resume.board} alt="" draggable={false} />
}

function Words({ text }: { text: string[] }) {
  return (
    <div className="unseen">
      {text.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
    </div>
  )
}

// In front of the viewer. Further pages follow below the one from the board.
export function Paper({ ready }: { ready: boolean }) {
  return (
    <>
      <Print />
      <img
        className="page-print"
        src={ready ? first.src : undefined}
        alt={'Résumé of ' + profile.fullName}
        draggable={false}
      />
      <Words text={first.text} />
      <div className="more-pages">
        {others.map(({ src, width, height, text }) => (
          <div key={src}>
            <img src={src} alt="" width={width} height={height} draggable={false} loading="lazy" />
            <Words text={text} />
          </div>
        ))}
      </div>
    </>
  )
}

// Without room beside the text, the page opens over everything, large enough to
// read and to move about.
export function Reader() {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <div className="reader">
      <button
        className="reader-open"
        aria-label="Read résumé"
        onClick={() => {
          dialog.current!.showModal()
          dialog.current!.querySelector('.reader-pages')!.scrollTo(0, 0)
        }}
      >
        <img src={first.src} alt="" style={paperShape} draggable={false} />
      </button>
      <dialog
        ref={dialog}
        aria-label="Résumé"
        // Escape closes the reader and leaves the page open.
        onKeyDown={(event) => event.key === 'Escape' && event.stopPropagation()}
      >
        <div className="reader-pages" tabIndex={0}>
          {resume.pages.map(({ src, width, height, text }) => (
            <div key={src}>
              <img
                src={src}
                alt=""
                width={width}
                height={height}
                draggable={false}
                loading="lazy"
              />
              <Words text={text} />
            </div>
          ))}
        </div>
        <button className="reader-close" onClick={() => dialog.current!.close()}>
          Close
        </button>
      </dialog>
    </div>
  )
}
