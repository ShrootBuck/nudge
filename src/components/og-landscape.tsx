// The sky and mountains follow Codeforces rating colors, with gold for Nudge.
export function landscapeColors(rating?: number | null) {
  if (rating === undefined) return ["#ffda70", "#ec784c", "#673869"];
  if (rating === null || rating < 1200)
    return ["#dceafa", "#7996bb", "#394575"];
  if (rating < 1400) return ["#83ffc2", "#1bb693", "#18556b"];
  if (rating < 1600) return ["#74f5ff", "#109ecd", "#243c8b"];
  if (rating < 1900) return ["#83ceff", "#377fff", "#343598"];
  if (rating < 2100) return ["#d9a5ff", "#a059fc", "#512790"];
  if (rating < 2400) return ["#ffb269", "#e96035", "#812863"];
  return ["#ff8893", "#ea335c", "#721954"];
}

// Work on a four-pixel grid. Batch the little details into paths so the
// renderer doesn't have to lay out hundreds of individual elements.
function scenery(id: string) {
  let seed = 1;
  for (const c of id) seed = Math.imul(seed, 31) + c.charCodeAt(0);
  function random(limit: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * limit);
  }

  let stars = "";
  for (let i = 0; i < 135; i++) {
    stars += `M${random(300)} ${random(81)}h1v1h-1z`;
  }

  // Successive ridges descend into the valley to the left of the flag.
  function ridge(y: number, amplitude: number) {
    const phase = random(16) / 10;
    let path = `M0 158V${y}`;
    for (let x = 0; x < 300; x += 2) {
      const height = Math.abs(Math.sin(x * 0.055 + y + phase)) * amplitude;
      path += `H${x}V${y - Math.round(height) - random(4)}`;
    }
    return `${path}H300V158Z`;
  }

  let ripples = "";
  for (let i = 0; i < 90; i++) {
    const width = 1 + random(12);
    ripples += `M${160 + random(88)} ${113 + random(40)}h${width}v1h-${width}z`;
  }

  return { stars, ripples, far: ridge(100, 22), near: ridge(109, 12) };
}

export function OgLandscape({ id, colors }: { id: string; colors: string[] }) {
  const [light, vivid, dark] = colors;
  const { stars, ripples, far, near } = scenery(id);
  const ink = "#090e20";
  return (
    <svg
      width="1200"
      height="632"
      viewBox="0 0 300 158"
      style={{ position: "absolute", top: 0, left: 0 }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor={ink} />
          <stop offset=".22" stopColor={dark} />
          <stop offset=".46" stopColor={vivid} />
          <stop offset=".67" stopColor={light} />
          <stop offset=".73" stopColor={vivid} />
          <stop offset="1" stopColor={ink} />
        </linearGradient>
        <radialGradient id="glow">
          <stop stopColor="#fff4c9" />
          <stop offset=".48" stopColor={light} />
          <stop offset="1" stopColor={light} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#fffde2" />
          <stop offset="1" stopColor="#ffbf77" />
        </linearGradient>
        <linearGradient id="lake" x2="0" y2="1">
          <stop stopColor={vivid} />
          <stop offset="1" stopColor={ink} />
        </linearGradient>
        <linearGradient id="shade">
          <stop stopColor={ink} />
          <stop offset=".26" stopColor={ink} stopOpacity=".98" />
          <stop offset=".50" stopColor={ink} stopOpacity=".91" />
          <stop offset=".61" stopColor={ink} stopOpacity=".61" />
          <stop offset=".74" stopColor={ink} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0H300V158H0Z" />
      <circle cx="241" cy="68" r="71" fill="url(#glow)" />
      <path d={stars} fill="white" opacity=".65" />
      <path
        fill="#fff9da"
        d="M197 32h1v2h2v1h-2v2h-1v-2h-2v-1h2z M269 14h1v3h2v1h-2v3h-1v-3h-2v-1h2z M155 15h1v1h1v1h-1v1h-1v-1h-1v-1h1z M282 36h1v1h1v1h-1v1h-1v-1h-1v-1h1z"
      />
      <path
        fill={light}
        d="M171 48h4v-2h4v-2h4v-2h4v-2h4v-1h-5v2h-5v2h-5v2h-5z M214 26h4v-2h4v-2h4v-2h4v-2h4v-2h4v-1h-5v2h-5v2h-5v2h-5v2h-4z"
      />
      <path fill="#fff" d="M169 46h4v3h-4zM212 24h4v3h-4z" />
      <path
        fill="url(#sun)"
        d="M234 37h14v1h4v2h4v2h3v2h3v3h3v3h2v3h2v4h2v5h1v12h-1v5h-2v4h-2v3h-2v3h-3v3h-3v2h-3v2h-4v2h-4v1h-14v-1h-4v-2h-4v-2h-3v-2h-3v-3h-3v-3h-2v-3h-2v-4h-2v-5h-1V62h1v-5h2v-4h2v-3h2v-3h3v-3h3v-2h3v-2h4v-2h4z"
      />
      <path
        fill={light}
        d="M152 64h28v-2h8v-2h16v2h9v1h12v2h-73z M175 71h26v1h-26z M260 56h12v-2h8v-2h9v2h11v4h-40z M251 74h27v-2h22v4h-49z"
      />
      <path fill={dark} opacity=".6" d={far} />
      <path fill={dark} d={near} />
      <path fill="url(#lake)" d="M0 111H300V158H0Z" />
      <path fill={light} d={ripples} opacity=".7" />
      <path
        fill="#ffe6b5"
        d="M215 112h19v1h-19z M222 115h17v1h-17z M218 118h12v1h-12z M221 120h7v1h-7z M214 125h9v1h-9z M218 129h5v1h-5z"
      />
      <path fill={dark} d="M0 115H173v3h9v3h9v4h7v2h-19v3h-42v28H0Z" />
      <path fill={ink} d="M0 119H159v3h8v4h8v4h8v3h10v3h9v3h11v4h9v15H0Z" />
      {/* Summit, with a rim of reflected light along the rock. */}
      <path
        fill={ink}
        d="M300 79h-9v3h-8v4h-9v3h-11v2h-12v-2h-15v1h-8v2h-5v6h4v4h7v5h6v8h-4v7h-6v4h-5v7h-6v3h-9v4h-9v4h-8v5h-9v9h116Z"
      />
      <path
        fill={dark}
        d="M223 95h18v2h-10v2h-4v-1h-4z M234 103h15v2h-5v4h-4v-2h-6z M236 115h7v7h-4v4h-6v4h-8v-4h5v-4h6z M210 140h7v-4h7v-3h6v4h-4v4h-7v3h-9z"
      />
      <path
        fill={vivid}
        d="M223 92h5v-2h8v-1h15v2h-13v2h-10v2h-5z M230 122h6v-7h2v9h-8z"
      />
      <path
        fill={ink}
        d="M241 57h2v33h-2z M243 59h8v2h7v-1h4v12h-4v1h-7v-2h-8z"
      />
      <path fill="#f4a62f" d="M243 60h7v2h9v-1h2v10h-3v1h-7v-2h-8z" />
      <path fill="#ffda58" d="M243 60h7v2h3v8h-2v-2h-8z" />
      {[
        [166, 128, 2],
        [178, 132, 1],
        [265, 95, 1],
        [276, 93, 2],
        [290, 97, 3],
        [300, 89, 2],
      ].map(([x, y, s]) => (
        <path
          key={x}
          fill={ink}
          transform={`translate(${x} ${y}) scale(${s})`}
          d="M0 -19h1v4h1v2h1v2h-1v1h1v2h1v1h-2v1h2v1h1v2h-4v4h-1v-4h-4v-2h1v-1h2v-1h-2v-1h1v-2h1v-1h-1v-2h1v-2h1z"
        />
      ))}
      <path fill="url(#shade)" d="M0 0H300V158H0Z" />
    </svg>
  );
}
