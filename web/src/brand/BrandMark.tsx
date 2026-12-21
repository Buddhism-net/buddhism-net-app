import { APP_NAME, LOGO } from './brand';

// BrandMark renders the Buddhism.net primary logo, in the variant for the shell's light or dark
// theme. `className` sets its height; the width follows the artwork.
export function BrandMark({ className = 'h-9' }: { className?: string }) {
  return (
    <>
      <img src={LOGO.light} alt={APP_NAME} className={`${className} w-auto block dark:hidden`} />
      <img src={LOGO.dark} alt={APP_NAME} className={`${className} w-auto hidden dark:block`} />
    </>
  );
}
