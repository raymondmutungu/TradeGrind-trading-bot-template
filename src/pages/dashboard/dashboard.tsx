import React from 'react';
import classNames from 'classnames';
import { observer } from 'mobx-react-lite';
import Text from '@/components/shared_ui/text';
import { useApiBase } from '@/hooks/useApiBase';
import { useStore } from '@/hooks/useStore';
import { localize } from '@deriv-com/translations';
import { useDevice } from '@deriv-com/ui';
import OnboardTourHandler from '../tutorials/dbot-tours/onboarding-tour';
import Announcements from './announcements';
import Cards from './cards';
import InfoPanel from './info-panel';

type TMobileIconGuide = {
    handleTabChange: (active_number: number) => void;
};

const DashboardComponent = observer(({ handleTabChange }: TMobileIconGuide) => {
    const { load_modal, dashboard, client } = useStore();
    const { dashboard_strategies } = load_modal;
    const { active_tab, active_tour, is_info_panel_visible, setInfoPanelVisibility } = dashboard;
    const has_dashboard_strategies = !!dashboard_strategies?.length;
    const { isDesktop, isTablet } = useDevice();
    const { activeLoginid } = useApiBase();
    const currentHour = new Date().getHours();
    const timeGreeting =
        currentHour < 12
            ? localize('Good morning')
            : currentHour < 18
              ? localize('Good afternoon')
              : localize('Good evening');

    return (
        <React.Fragment>
            <div
                className={classNames('tab__dashboard', {
                    'tab__dashboard--tour-active': active_tour,
                })}
            >
                <div className='tab__dashboard__content'>
                    {client.is_logged_in && (
                        <Announcements is_mobile={!isDesktop} is_tablet={isTablet} handleTabChange={handleTabChange} />
                    )}
                    <div className='quick-panel'>
                        <div
                            className={classNames('tab__dashboard__header', 'tradegrind-dashboard-intro', {
                                'tab__dashboard__header--listed': isDesktop && has_dashboard_strategies,
                            })}
                        >
                            <div className='tradegrind-dashboard-eyebrow'>TRADEGRIND <span>•</span> YOUR TRADING WORKSPACE</div>
                            {!is_info_panel_visible && isDesktop && (
                                <button
                                    type='button'
                                    className='tradegrind-help-toggle'
                                    onClick={() => setInfoPanelVisibility(true)}
                                >
                                    {localize('Open TradeGrind guide & FAQs')}
                                </button>
                            )}
                            {client.is_logged_in && activeLoginid && (
                                <Text
                                    className='tradegrind-greeting'
                                    as='p'
                                    color='prominent'
                                    size={isDesktop ? 'xs' : 'xxs'}
                                    weight='bold'
                                >
                                    {`${timeGreeting}, ${activeLoginid} 👋`}
                                </Text>
                            )}
                            {!has_dashboard_strategies && (
                                <Text
                                    className='title'
                                    as='h2'
                                    color='prominent'
                                    size={isDesktop ? 'sm' : 's'}
                                    lineHeight='xxl'
                                    weight='bold'
                                >
                                    {localize('Welcome to TradeGrind')}
                                </Text>
                            )}
                            <Text
                                as='p'
                                color='prominent'
                                lineHeight='s'
                                size={isDesktop ? 's' : 'xxs'}
                                className={classNames('subtitle', { 'subtitle__has-list': has_dashboard_strategies })}
                            >
                                {localize(
                                    'Your space to build, test, and manage trading bots. Start with a strategy, shape it in the Bot Builder, and make your next trading idea happen.'
                                )}
                            </Text>
                        </div>
                        <Cards has_dashboard_strategies={has_dashboard_strategies} is_mobile={!isDesktop} />
                    </div>
                </div>
            </div>
            <InfoPanel />
            {active_tab === 0 && <OnboardTourHandler is_mobile={!isDesktop} />}
        </React.Fragment>
    );
});

export default DashboardComponent;
