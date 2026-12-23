import { memo, type CSSProperties } from 'react'
import { ShieldCheck, CodeXml, Database, Package, MessagesSquare } from 'lucide-react'
import { brandFor } from './brands'
import type { Article } from '../worker/types'

// One shared set of etched linework, reused by all the article images.
export const IllustrationLibrary = memo(function IllustrationLibrary() {
  return (
    <svg
      aria-hidden="true"
      stroke="#191916"
      strokeLinecap="round"
      fill="none"
      style={{ position: 'absolute', width: 0, height: 0 }}
    >
      <defs>
        <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <path d="M1 0v4" strokeWidth="1.1" />
        </pattern>
        <pattern id="dither" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M1 1h.2M3 3h.2" strokeWidth=".95" />
        </pattern>
        <pattern id="shade" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(65)">
          <path d="M1 0v3" strokeWidth="1.9" />
        </pattern>
        <pattern id="rays" width="3" height="3" patternUnits="userSpaceOnUse">
          <circle r=".52" cx="1" cy="1" fill="var(--paper)" stroke="none" />
        </pattern>
        <pattern id="scan" width="2" height="2.5" patternUnits="userSpaceOnUse">
          <path d="M0 0h2" stroke="var(--paper)" strokeWidth=".45" opacity=".54" />
        </pattern>
        <g id="scenery">
          <circle cx="240" cy="141" r="126" stroke="none" fill="var(--red)" />
          <circle cx="240" cy="141" r="126" stroke="none" fill="url(#rays)" />
          <g strokeWidth=".9">
            <path d="M5 233h393M18 238h64m204 0h125M12 246h120m216 0h47M57 258H9m278 8h112M2 264h36m328 13h18m-51-23h85M8 280h101m154 9h86M89 296h178m-135 5h111" />
            {Array.from({ length: 27 }, (_, i) => (
              <path key={i} d={`M${48 + ((i * 11) % 35)} ${244 + i * 1.9}h${254 + ((i * 17) % 33)}`} />
            ))}
          </g>
          <g fill="var(--paper)" strokeWidth="1.2">
            <path d="M282 99h122l-16-3q-3-12-18-10-6-19-25-12-12-17-29 4-13-1-17 13z" />
            <path d="M25 119h131l-15-5q-3-13-18-10-10-19-27-12-16-23-32 3-15-1-18 12-12-2-21 12Z" />
            <path d="M315 174h96l-9-4q-9-11-20-7-5-11-17-9-7-17-25-7l-13 14Z" />
            <path d="M2 189h107l-5-12-15-9-19 4q-12-15-29 3-14-4-22 9z" />
            <path d="M40 115h69m-52-4h34m-30-5h10m-12-6q3-6 10-5m23 3q9-7 19 4m210-15q9-15 22-7m-20 15h57m-24-4h12m0 77h21M25 185h52m-22-5h16" />
          </g>
          <g strokeWidth="1.3">
            {[
              [61, 63, 9],
              [103, 32, 4],
              [370, 126, 7],
              [393, 46, 4],
              [34, 150, 5],
              [44, 209, 5],
              [355, 203, 4],
              [149, 24, 4],
            ].map(([x, y, r]) => (
              <path key={x} d={`M${x - r} ${y}h${r * 2}m-${r} -${r}v${r * 2}`} />
            ))}
          </g>
          <g fill="currentColor" stroke="none">
            {[
              [88, 72],
              [70, 41],
              [24, 92],
              [112, 49],
              [128, 65],
              [388, 130],
              [380, 58],
              [403, 142],
              [377, 189],
              [61, 199],
              [8, 158],
              [343, 40],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="1.35" />
            ))}
          </g>
        </g>
        <g id="monitor">
          <path d="M308 218c38 5 97-5 88 17-5 14-53 8-58 18-5 11 22 9 26 17" strokeWidth="4" />
          <path
            d="M308 217c38 5 97-5 88 17-5 14-53 8-58 18-5 11 22 9 26 17"
            stroke="var(--paper)"
            strokeWidth="1"
          />
          <path d="m113 246 141 29 91-29-144-23Z" fill="currentColor" />
          <g strokeWidth="2.4" fill="var(--paper)">
            <path d="m95 191 70-16 157 9 1 49-79 28-148-21Z" />
            <path d="m95 191 150 16 77-23-149-8Z" fill="url(#dither)" />
            <path d="m245 207 77-23 1 49-79 28Z" fill="url(#shade)" />
            <path d="M108 188V62q0-10 11-11l136-12 65 21q6 2 6 12l-7 108-74 23Z" />
            <path d="m116 52 129-11 72 20-69 5Z" fill="url(#dither)" strokeWidth="1" />
            <path d="M245 66l78-3-3 117-73 23Z" fill="url(#hatch)" />
            <path d="m293 65 27-1-3 116-29 8Z" fill="url(#shade)" strokeWidth="1" />
            <path d="M108 186 104 61q0-11 10-11l131 12q11 0 10 11l-4 121q0 11-10 10l-126-13q-7 0-7-5Z" />
          </g>
          <path
            d="M111 178q-5 10 7 11l120 13q10 1 10-9l4-122-6 7-7 99-15 9-101-8Z"
            fill="url(#dither)"
            stroke="none"
          />
          <path
            d="m120 65 113 10q9 1 8 12l-2 79q0 10-10 9l-109-10q-6-1-6-10l-2-79q0-11 8-11Z"
            fill="url(#hatch)"
          />
          <path
            d="M129 75q-11 0-10 12l1 57q0 13 11 14l89 9q11 0 11-11l2-59q0-14-13-15Z"
            fill="currentColor"
            strokeWidth="3"
          />
          <path d="M129 75q-11 0-10 12l1 57q0 13 11 14l89 9q11 0 11-11l2-59q0-14-13-15Z" fill="url(#scan)" />
          <g stroke="var(--paper)" transform="matrix(1 .09 0 1 126 77)">
            <path d="M9 21V13q0-6 7-6h16m-22 60h9" strokeWidth="1.1" />
          </g>
          <path d="m119 174 10 1v7l-10-1Z" fill="currentColor" />
          <path d="m197 183 34 3m-35 1 35 3" strokeWidth="2" />
          <g strokeWidth="2.5">
            {Array.from({ length: 14 }, (_, i) => (
              <path key={i} d={`M${263 + i * 3.7} ${145 - i * 0.75}l-1 29`} />
            ))}
          </g>
          <path d="m102 199 136 15-1 37-134-18Z" fill="url(#dither)" />
          <path d="m174 213 57 6v21l-57-7Z" fill="var(--paper)" />
          <path d="m182 221 41 5m-11 5 9 1M109 208l14 2v9l-14-2Z" strokeWidth="3" />
          <circle cx="159" cy="222" r="3" strokeWidth="1" fill="var(--red)" />
          <g fill="var(--paper)" strokeWidth="2">
            <path d="m37 269 51-31 153 24 1 10-51 30L38 278Z" />
            <path d="m38 269 153 25 50-32m-50 32v8" />
            <path d="m192 295 49-32v9l-49 29Z" fill="url(#shade)" />
            <path d="m39 270 151 25v6L39 277Z" fill="url(#hatch)" strokeWidth="1" />
          </g>
          <g transform="matrix(1 .16 -1.4 .84 89 241)" strokeWidth="1">
            {Array.from({ length: 5 }, (_, r) =>
              Array.from({ length: 14 }, (_, j) =>
                r === 4 && j > 2 && j < 10 ? null : (
                  <path
                    key={r + '-' + j}
                    d={`M${j * 10} ${r * 5.6}h${r === 4 && j === 2 ? 78 : 8}v4h-${r === 4 && j === 2 ? 78 : 8}Z`}
                    fill={r === 0 || j === 13 ? 'currentColor' : 'var(--paper)'}
                  />
                ),
              ),
            )}
          </g>
          <path
            d="M317 259q-24-1-36 16-2 7 22 11 15 3 26-11 8-12-12-16Z"
            fill="var(--paper)"
            strokeWidth="2"
          />
          <path d="m299 264 28 6m-13-9-5 6m-25 7q23 19 46-4l-9 13-22 3-16-6Z" fill="url(#shade)" />
          <path d="M316 259c33-20 65 0 49 9-12 6-29 4-34 10" strokeWidth="2.5" />
        </g>
        <Disk />
        <Chip />
      </defs>
    </svg>
  )
})

// The label and chip face have the same local centre, so the logo stays upright.
const diskTransform = 'translate(204 160) rotate(-10) skewY(4)'
function Disk() {
  return (
    <g id="disk">
      <ellipse cx="207" cy="278" rx="143" ry="10" fill="url(#shade)" stroke="none" />
      <g transform={diskTransform} strokeWidth="3">
        <path d="M-98-116H83l28 27v195l-10 9h-202l-8-9v-214Z" fill="currentColor" />
        <path d="M-105-119H74l28 28v193q0 6-6 6h-200q-7 0-7-8v-212q0-7 6-7Z" fill="var(--paper)" />
        <path d="M-104-115h175l27 27v191h-202Z" fill="url(#hatch)" />
        <path d="M-76-118H65v69q0 6-6 6H-70q-6 0-6-6Z" fill="currentColor" />
        <path d="M-50-117H60v68H-50Z" fill="var(--paper)" />
        <path d="M-49-115H59v64H-49Z" fill="url(#dither)" stroke="none" />
        <path d="M18-109h25v51H18Z" fill="currentColor" />
        <path d="M-78 106V-24q0-6 6-6H63q6 0 6 6v130Z" fill="var(--paper)" />
        <path d="M-76 87H67v16H-76Z" fill="var(--red)" stroke="none" />
        <path d="M-73 83H64M-63 74H55" strokeWidth="2" />
        <path d="M-102 80h13v15h-13Zm181 0h12v15H79Z" fill="currentColor" />
        <path d="m-96-101-6 9h12Z" fill="currentColor" />
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} d={'M-99 ' + (-26 + i * 7) + 'h12'} />
        ))}
      </g>
    </g>
  )
}
const chipTransform = 'translate(208 160) rotate(-12) skewX(5)'
function Chip() {
  return (
    <g id="chip">
      <path d="M69 268 230 241l123 12-158 35Z" fill="url(#shade)" stroke="none" />
      <g transform={chipTransform} fill="var(--paper)" strokeWidth="3">
        {[0, 90, 180, 270].map((r) => (
          <g key={r} transform={'rotate(' + r + ')'}>
            {Array.from({ length: 10 }, (_, i) => (
              <g key={i} transform={'translate(' + (-78 + 17 * i) + ' 0)'}>
                <path d="M-4-84v-27l4-6h7v33Z" />
                <path d="M3-86v-25H-3" strokeWidth="2" />
              </g>
            ))}
          </g>
        ))}
        <rect x="-91" y="-86" width="190" height="188" rx="8" fill="currentColor" />
        <rect x="-95" y="-95" width="188" height="188" rx="7" />
        <rect x="-90" y="-90" width="177" height="177" fill="url(#hatch)" rx="4" />
        <path d="M-69-76H60L76-61V69q0 5-6 5H-70q-6 0-6-6V-69Z" fill="currentColor" />
        <path d="M-63-58v-5h13m96 123h16V49" stroke="var(--paper)" fill="none" />
        <circle cx="-59" cy="56" r="5" fill="var(--red)" />
      </g>
    </g>
  )
}

export function Engraving({ article: a, feature = false }: { article: Article; feature?: boolean }) {
  const { logo, accent } = brandFor(a)
  const Glyph = a.security
    ? ShieldCheck
    : a.category === 'Databases'
      ? Database
      : a.release
        ? Package
        : a.category === 'Community'
          ? MessagesSquare
          : CodeXml
  const template = feature
    ? 'monitor'
    : a.category === 'Databases' || logo === 'postgresql' || logo === 'sqlite'
      ? 'disk'
      : logo === 'cloudflare'
        ? 'monitor'
        : logo === 'kubernetes'
          ? 'chip'
          : (['monitor', 'chip', 'disk'] as const)[a.id.charCodeAt(0) % 3]
  const transform = {
    monitor: 'matrix(1 .09 0 1 176 121)',
    disk: diskTransform + ' translate(-4 22)',
    chip: chipTransform,
  }[template]
  const scale =
    template === 'monitor'
      ? ['cloudflare', 'go', 'docker'].includes(logo || '')
        ? 86
        : 66
      : template === 'chip'
        ? 104
        : 96
  return (
    <svg
      viewBox="0 0 420 324"
      className="engraving"
      data-mark={logo}
      data-template={template}
      style={{ '--red': accent } as CSSProperties}
      aria-label={(a.releaseProject || a.primaryTopic || a.sourceName) + ' illustration'}
      role="img"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <use href="#scenery" />
      <use href={'#' + template} />
      <g transform={transform}>
        {logo ? (
          <image
            href={'/marks/' + logo + '.svg'}
            width={scale}
            height={scale}
            x={-scale / 2}
            y={-scale / 2}
            style={{ filter: template === 'disk' ? 'brightness(0.15)' : 'brightness(0) invert(1)' }}
          />
        ) : (
          <Glyph
            x={-scale / 2}
            y={-scale / 2}
            width={scale}
            height={scale}
            stroke={template === 'disk' ? 'currentColor' : 'var(--paper)'}
          />
        )}
      </g>
    </svg>
  )
}
