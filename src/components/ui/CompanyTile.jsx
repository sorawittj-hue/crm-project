import { companyHue, companyInitials } from '../../lib/companyMark';
import { cn } from '../../lib/utils';

const SIZES = { sm: 'h-7 w-7 rounded-md text-[11px]', md: 'h-9 w-9 rounded-lg text-[13px]', lg: 'h-12 w-12 rounded-xl text-base' };

/** Initials on a colour that is always the same for the same company, so it can be spotted at a glance. */
export default function CompanyTile({ name, size = 'md', className }) {
  return (
    <span aria-hidden="true" className={cn('company-tile', SIZES[size], className)} style={{ '--hue': companyHue(name) }}>
      {companyInitials(name)}
    </span>
  );
}
