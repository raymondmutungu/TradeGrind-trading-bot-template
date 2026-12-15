import { observer } from 'mobx-react-lite';
import { useStore } from '@/hooks/useStore';
import { DBOT_TABS } from '@/constants/bot-contents';
import { localize } from '@deriv-com/translations';
import './menu-items.scss';

const navigation_items = [
    { id: DBOT_TABS.DASHBOARD, label: localize('Dashboard') },
    { id: DBOT_TABS.BOT_BUILDER, label: localize('Bot Builder') },
    { id: DBOT_TABS.CHART, label: localize('Charts') },
    { id: DBOT_TABS.TUTORIAL, label: localize('Tutorials') },
];

export const MenuItems = observer(() => {
    // The store can be null while the application is initializing.
    // Keep the header safe during that period and render navigation only
    // when both the authenticated client and dashboard store are available.
    const store = useStore();
    const client = store?.client;
    const dashboard = store?.dashboard;

    if (!client?.is_logged_in || !dashboard) return null;

    return (
        <nav className='tradegrind-nav' aria-label={localize('Main navigation')}>
            {navigation_items.map(item => (
                <button
                    key={item.id}
                    type='button'
                    className={`tradegrind-nav__item${dashboard.active_tab === item.id ? ' tradegrind-nav__item--active' : ''}`}
                    aria-current={dashboard.active_tab === item.id ? 'page' : undefined}
                    onClick={() => dashboard.setActiveTab(item.id)}
                >
                    {item.label}
                </button>
            ))}
        </nav>
    );
});

export const TradershubLink = observer(() => null);

type MenuItemsType = typeof MenuItems & {
    TradershubLink: typeof TradershubLink;
};

(MenuItems as MenuItemsType).TradershubLink = TradershubLink;

export default MenuItems as MenuItemsType;
