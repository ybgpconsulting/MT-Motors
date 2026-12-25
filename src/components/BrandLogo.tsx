type BrandLogoProps = {
  className?: string;
};

/** Official MT Motors horizontal mark, shared by public and admin layouts. */
export function BrandLogo({ className = '' }: BrandLogoProps) {
  return <img className={`brand__logo ${className}`.trim()} src="/brand/mt-motors-logo.webp" alt="" width={552} height={92} />;
}
