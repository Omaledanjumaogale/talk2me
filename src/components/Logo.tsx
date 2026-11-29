interface LogoProps {
  size?: number;
  wordmark?: boolean;
  className?: string;
}

export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src="/logo-mark.svg"
      width={size}
      height={size}
      alt=""
      className={`logo-mark ${className}`}
      draggable={false}
    />
  );
}

export function Logo({ size = 40, wordmark = true, className = "" }: LogoProps) {
  return (
    <span className={`logo ${className}`} aria-label="Talk2Me">
      <LogoMark size={size} />
      {wordmark && (
        <span className="logo-word" aria-hidden="true">
          talk<span>2</span>me
        </span>
      )}
    </span>
  );
}
