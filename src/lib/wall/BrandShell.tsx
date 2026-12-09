import { brand, brandCssVars } from './brand'
import { displayFont, thaiFont } from './fonts'

// Wraps every Wish Wall page: brand colors (CSS variables) and fonts.
export default function BrandShell({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${displayFont.variable} ${thaiFont.variable} font-[family-name:var(--font-wall-thai)]`} data-brand={brand.id}>
      <style dangerouslySetInnerHTML={{ __html: brandCssVars(brand) }} />
      {children}
    </div>
  )
}
