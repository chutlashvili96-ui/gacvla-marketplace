import { AVATAR_PARTS, type AvatarConfig } from "@/lib/avatar-art";

/** Animated cartoon avatar drawn as inline SVG (gentle bobbing and blinking; still when motion is reduced). */
export function AvatarArt({ config, className = "size-16" }: { config: AvatarConfig; className?: string }) {
  const bg = AVATAR_PARTS.b.colors[config.b];
  const skin = AVATAR_PARTS.s.colors[config.s];
  const hair = AVATAR_PARTS.c.colors[config.c];
  const shirt = AVATAR_PARTS.t.colors[config.t];
  const ink = "#1F2430";
  const back = config.h === 2 ? <path d="M26 52c-2-26 10-34 24-34s26 8 24 34c0 8 1 16 4 22H22c3-6 4-14 4-22z" fill={hair} /> : config.h === 4 ? <circle cx="50" cy="15" r="9" fill={hair} /> : null;
  const front =
    config.h === 1 ? <path d="M27 44c0-17 10-25 23-25s23 8 23 25c-6-8-14-12-23-12s-17 4-23 12z" fill={hair} /> :
    config.h === 2 ? <path d="M27 46c0-18 9-27 23-27s23 9 23 27c-5-9-13-13-23-13s-18 4-23 13z" fill={hair} /> :
    config.h === 3 ? <g fill={hair}>{[[30, 36], [38, 27], [50, 24], [62, 27], [70, 36], [28, 46], [72, 46]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="9" />)}</g> :
    config.h === 4 ? <path d="M27 44c0-17 10-25 23-25s23 8 23 25c-6-8-14-12-23-12s-17 4-23 12z" fill={hair} /> :
    config.h === 5 ? <path d="M27 44l3-17 9 8 6-16 6 15 8-12 3 16 11 6c-6-5-14-8-23-8s-17 3-23 8z" fill={hair} /> : null;
  const eyes =
    config.e === 0 ? <g fill={ink} className="avatar-blink"><circle cx="41" cy="50" r="3.2" /><circle cx="59" cy="50" r="3.2" /></g> :
    config.e === 1 ? <g fill="none" stroke={ink} strokeWidth="2.8" strokeLinecap="round"><path d="M37 52q4-6 8 0" /><path d="M55 52q4-6 8 0" /></g> :
    config.e === 2 ? <g className="avatar-blink"><circle cx="41" cy="50" r="5.5" fill="#fff" /><circle cx="59" cy="50" r="5.5" fill="#fff" /><circle cx="41" cy="50" r="2.8" fill={ink} /><circle cx="59" cy="50" r="2.8" fill={ink} /></g> :
    <g stroke={ink} strokeWidth="2.8" strokeLinecap="round"><path d="M37 50h8" /><path d="M55 50h8" /></g>;
  const mouth =
    config.m === 0 ? <path d="M43 61q7 6 14 0" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" /> :
    config.m === 1 ? <path d="M41 59h18q-1 10-9 10t-9-10z" fill={ink} /> :
    config.m === 2 ? <ellipse cx="50" cy="63" rx="3.5" ry="4.5" fill={ink} /> :
    <path d="M44 63h12" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />;
  const acc =
    config.a === 1 ? <g fill="none" stroke={ink} strokeWidth="2"><circle cx="41" cy="50" r="7.5" /><circle cx="59" cy="50" r="7.5" /><path d="M48.5 50h3" /></g> :
    config.a === 2 ? <g fill={ink}><rect x="32" y="44" width="16" height="10" rx="4" /><rect x="52" y="44" width="16" height="10" rx="4" /><rect x="47" y="47" width="6" height="2.4" /></g> :
    config.a === 3 ? <path d="M27 40q23-13 46 0v5q-23-11-46 0z" fill="#E5484D" /> : null;
  return (
    <svg viewBox="0 0 100 100" className={`${className} shrink-0 rounded-full`} aria-hidden="true">
      <rect width="100" height="100" fill={bg} />
      <g className="avatar-bob">
        {back}
        <path d="M18 100c0-17 14-26 32-26s32 9 32 26z" fill={shirt} />
        <rect x="43" y="64" width="14" height="14" rx="5" fill={skin} />
        <ellipse cx="50" cy="50" rx="23" ry="26" fill={skin} />
        {front}
        {eyes}
        {mouth}
        {acc}
      </g>
    </svg>
  );
}
