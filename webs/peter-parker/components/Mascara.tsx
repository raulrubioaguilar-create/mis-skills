import type { Variante } from "@/content/datos";

const MARINO = "#1f2a4d";
const ROJO = "#d63028";
const NEGRO = "#07080c";

/** Visor corrido de diseño propio; `tinte` lo oscurece en los trajes de noche. */
function Visor({ tinte = "url(#cristal)", alto = 1 }: { tinte?: string; alto?: number }) {
  return (
    <path
      className="mascara-ojo"
      d={`M42 ${108 - 6 * alto}Q100 ${84 - 8 * alto} 158 ${108 - 6 * alto}Q164 ${118} 152 ${126 + 4 * alto}Q100 ${112} 48 ${126 + 4 * alto}Q36 118 42 ${108 - 6 * alto}Z`}
      fill={tinte}
      stroke={NEGRO}
      strokeWidth="7"
      strokeLinejoin="round"
    />
  );
}

/** Máscaras de frente, una por traje. Todas son diseño original. */
export default function Mascara({ v }: { v: Variante }) {
  const cabeza = "M100 18C148 18 172 58 172 112C172 172 140 222 100 222C60 222 28 172 28 112C28 58 52 18 100 18Z";
  return (
    <svg viewBox="0 0 200 240" className="mascara" aria-hidden>
      <defs>
        <linearGradient id="cristal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbf7ef" />
          <stop offset="1" stopColor="#c9dbe6" />
        </linearGradient>
        <radialGradient id="volumen" cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity=".22" />
          <stop offset="1" stopColor="#000" stopOpacity=".35" />
        </radialGradient>
        <pattern id="rombo" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0H26M0 0V26" stroke={ROJO} strokeWidth="1.6" opacity=".75" />
        </pattern>
        <pattern id="punto" width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M0 4H8" stroke="#fff" strokeWidth="1.2" opacity=".12" />
        </pattern>
        <clipPath id={`c-${v}`}>
          <path d={cabeza} />
        </clipPath>
      </defs>

      {v === "casero" && (
        <>
          <path d="M100 6C160 6 192 56 192 116C192 186 156 236 100 236C44 236 8 186 8 116C8 56 40 6 100 6Z" fill="#9a9ea6" />
          <path d={cabeza} fill="#2b3350" />
          <path d="M28 104H172" stroke={NEGRO} strokeWidth="9" />
          <circle cx="70" cy="104" r="22" fill="url(#cristal)" stroke={NEGRO} strokeWidth="7" className="mascara-ojo" />
          <circle cx="130" cy="104" r="22" fill="url(#cristal)" stroke={NEGRO} strokeWidth="7" className="mascara-ojo" />
        </>
      )}
      {v === "neopreno" && (
        <>
          <path d={cabeza} fill="#16181f" />
          <path d="M100 18V222" stroke={ROJO} strokeWidth="4" strokeDasharray="10 7" />
          <ellipse cx="70" cy="108" rx="20" ry="13" fill="url(#cristal)" stroke={NEGRO} strokeWidth="7" className="mascara-ojo" />
          <ellipse cx="130" cy="108" rx="20" ry="13" fill="url(#cristal)" stroke={NEGRO} strokeWidth="7" className="mascara-ojo" />
        </>
      )}
      {v === "nocturno" && (
        <>
          <path d={cabeza} fill="#151c36" />
          <g clipPath={`url(#c-${v})`}>
            <rect width="200" height="240" fill="url(#punto)" />
          </g>
          <Visor tinte="#3a4866" />
        </>
      )}
      {v === "visor" && (
        <>
          <path d={cabeza} fill={MARINO} />
          <path d="M100 18V222" stroke={ROJO} strokeWidth="5" />
          <Visor alto={1.3} />
          <circle cx="100" cy="106" r="7" fill="none" stroke={NEGRO} strokeWidth="3" />
        </>
      )}
      {v === "invierno" && (
        <>
          <path d={cabeza} fill={MARINO} />
          <g clipPath={`url(#c-${v})`}>
            {Array.from({ length: 22 }, (_, i) => (
              <path key={i} d={`M0 ${20 + i * 10}H200`} stroke="#fff" strokeOpacity=".08" strokeWidth="4" />
            ))}
          </g>
          <Visor />
          <path d="M30 186Q100 214 170 186L176 226Q100 250 24 226Z" fill={ROJO} />
          <path d="M44 196V230M64 202V236M84 205V238M104 206V238M124 205V238M144 202V236M160 197V230" stroke="#9c2119" strokeWidth="3" />
        </>
      )}
      {v === "ahora" && (
        <>
          <path d={cabeza} fill={MARINO} />
          <g clipPath={`url(#c-${v})`}>
            <rect width="200" height="240" fill="url(#rombo)" />
          </g>
          <path d="M100 18V222" stroke={ROJO} strokeWidth="5" />
          <Visor />
          <path d="M58 196Q100 212 142 196" stroke={ROJO} strokeWidth="8" fill="none" strokeLinecap="round" />
        </>
      )}
      <path d={cabeza} fill="url(#volumen)" pointerEvents="none" />
    </svg>
  );
}
