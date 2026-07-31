interface IconProps {
  name: string;
  className?: string;
  size?: number;
}

export function Icon({ name, className = '', size = 20 }: IconProps) {
  return (
    <svg className={`ic ${className}`} width={size} height={size} style={{ width: size, height: size }}>
      <use href={`#${name}`} />
    </svg>
  );
}
