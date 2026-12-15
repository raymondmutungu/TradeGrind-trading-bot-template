// TradeGrind branded application header logo
import brandConfig from '@/../brand.config.json';
import { localize } from '@deriv-com/translations';
import { useDevice } from '@deriv-com/ui';
import { BrandLogo } from './BrandLogo';
import './app-logo.scss';

export const AppLogo = () => {
    const { isDesktop } = useDevice();
    const logoConfig = brandConfig.platform.logo;
    const logoUrl = logoConfig.link_url || '/';

    if (!isDesktop) return null;

    return (
        <a href={logoUrl} className='app-header__logo' aria-label={localize('Home')}>
            <BrandLogo width={34} height={34} />
            <span className='app-header__logo-name'>TradeGrind</span>
        </a>
    );
};
