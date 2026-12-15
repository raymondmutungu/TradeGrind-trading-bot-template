// TradeGrind brand mark is shown on desktop, tablet and mobile headers.
import brandConfig from '@/../brand.config.json';
import { localize } from '@deriv-com/translations';
import { BrandLogo } from './BrandLogo';
import './app-logo.scss';

export const AppLogo = () => {
    const logoConfig = brandConfig.platform.logo;
    const logoUrl = logoConfig.link_url || '/';

    return (
        <a href={logoUrl} className='app-header__logo' aria-label={localize('TradeGrind home')}>
            <BrandLogo width={34} height={34} />
            <span className='app-header__logo-name'>TradeGrind</span>
        </a>
    );
};
