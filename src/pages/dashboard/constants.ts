import { localize } from '@deriv-com/translations';

export type TSidebarItem = {
    label: string;
    content: { data: string; faq_id?: string }[];
    link: boolean;
};

export const SIDEBAR_INTRO = (): TSidebarItem[] => [
    {
        label: localize('Welcome to TradeGrind'),
        content: [
            {
                data: localize(
                    'Your trading workspace is ready. Build strategies visually, explore your saved bots, and connect your ideas to the Deriv markets.'
                ),
            },
            { data: localize('New to TradeGrind? Start with the quick guide, then explore the answers to common questions below.') },
        ],
        link: false,
    },
    {
        label: localize('Getting started'),
        content: [{ data: localize('Explore the Bot Builder guide and learn how to create, test, and run your first strategy.') }],
        link: true,
    },
    {
        label: localize('Frequently asked questions'),
        content: [
            {
                data: localize('How do I build and run my first bot?'),
                faq_id: 'faq-0',
            },
            {
                data: localize('Where can I find the blocks for my strategy?'),
                faq_id: 'faq-1',
            },
            {
                data: localize('How do I remove or rearrange blocks?'),
                faq_id: 'faq-2',
            },
        ],
        link: true,
    },
];
