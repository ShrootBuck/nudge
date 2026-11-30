/** Keep the geometry and colors in sync with app/icon.svg. */
export function BrandMark({
  className,
  size = 32,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="9" fill="#f4c95d" />
      <g fill="#172b3a">
        <rect x="7" y="18" width="5" height="7" rx="1.5" />
        <rect x="13.5" y="13" width="5" height="12" rx="1.5" opacity="0.55" />
        <rect x="20" y="7" width="5" height="18" rx="1.5" opacity="0.25" />
      </g>
    </svg>
  );
}
