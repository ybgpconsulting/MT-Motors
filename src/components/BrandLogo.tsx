type BrandLogoProps = {
  className?: string;
};

/** MT Motors horizontal mark, reversed (white lettering) for the dark interface. */
export function BrandLogo({ className = '' }: BrandLogoProps) {
  return <img className={`brand__logo ${className}`.trim()} src="/brand/mt-motors-logo-light.webp" alt="" width={640} height={80} />;
}
