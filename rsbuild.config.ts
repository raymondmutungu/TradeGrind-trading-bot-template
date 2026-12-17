import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';
import { pluginSass } from '@rsbuild/plugin-sass';
import { pluginBasicSsl } from './scripts/rsbuild-plugin-basic-ssl';

const path = require('path');

export default defineConfig({
    plugins: [
        pluginSass({
            sassLoaderOptions: {
                sourceMap: true,
                sassOptions: {
                    // includePaths: [path.resolve(__dirname, 'src')],
                },
                // additionalData: `@use "${path.resolve(__dirname, 'src/components/shared/styles')}" as *;`,
            },
            exclude: /node_modules/,
        }),
        pluginReact(),
        pluginBasicSsl(),
    ],
    source: {
        entry: {
            index: './src/main.tsx',
        },
        define: {
            'process.env': {
                APP_ENV: JSON.stringify(process.env.APP_ENV),
                CLIENT_ID: JSON.stringify(process.env.CLIENT_ID),
                APP_ID: JSON.stringify(process.env.APP_ID),
                GD_CLIENT_ID: JSON.stringify(process.env.GD_CLIENT_ID),
                GD_APP_ID: JSON.stringify(process.env.GD_APP_ID),
                GD_API_KEY: JSON.stringify(process.env.GD_API_KEY),
            },
        },
        alias: {
            react: path.resolve('./node_modules/react'),
            'react-dom': path.resolve('./node_modules/react-dom'),
            '@/external': path.resolve(__dirname, './src/external'),
            '@/components': path.resolve(__dirname, './src/components'),
            '@/hooks': path.resolve(__dirname, './src/hooks'),
            '@/utils': path.resolve(__dirname, './src/utils'),
            '@/constants': path.resolve(__dirname, './src/constants'),
            '@/stores': path.resolve(__dirname, './src/stores'),
            // Route the official core's socket singleton to TradeGrind's active Deriv session.
            '_common/base/socket_base
            '@deriv/api': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            // Both applications must observe the same MobX state and React runtime.
            mobx: path.resolve(__dirname, './node_modules/mobx'),
            'mobx-react-lite': path.resolve(__dirname, './node_modules/mobx-react-lite'),
        },
    },
    output: {
        copy: [
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/*',
                to: 'js/smartcharts/[name][ext]',
                globOptions: {
                    ignore: ['**/*.LICENSE.txt'],
                },
            },
            { from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/*', to: 'assets/[name][ext]' },
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/fonts/*',
                to: 'assets/fonts/[name][ext]',
            },
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/shaders/*',
                to: 'assets/shaders/[name][ext]',
            },
            { from: path.join(__dirname, 'public') },
        ],
    },
    html: {
        template: './index.html',
    },
    server: {
        port: 8443,
        compress: true,
    },
    dev: {
        hmr: true,
    },
    performance: {
        // Configure Rsbuild's native bundle analyzer
        bundleAnalyze:
            process.env.BUNDLE_ANALYZE === 'true'
                ? {
                      analyzerMode: 'server',
                      analyzerHost: 'localhost',
                      analyzerPort: 8888,
                      openAnalyzer: true,
                      generateStatsFile: true,
                      statsFilename: 'stats.json',
                  }
                : undefined,
    },
    tools: {
        rspack: {
            plugins: [],
            resolve: {},
            module: {
                rules: [
                    {
                        test: /\.xml$/,
                        exclude: /node_modules/,
                        use: 'raw-loader',
                    },
                ],
            },
        },
    },
});
: path.resolve(__dirname, './src/pages/dtrader/official-engine/shared-binary-socket-bridge.ts'),
            // Official monorepo package-local aliases. Core, trader and reports
            // have overlapping alias names, so resolve the known shared paths explicitly.
            '_common/base/server_time
            '@deriv/api': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            // Both applications must observe the same MobX state and React runtime.
            mobx: path.resolve(__dirname, './node_modules/mobx'),
            'mobx-react-lite': path.resolve(__dirname, './node_modules/mobx-react-lite'),
        },
    },
    output: {
        copy: [
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/*',
                to: 'js/smartcharts/[name][ext]',
                globOptions: {
                    ignore: ['**/*.LICENSE.txt'],
                },
            },
            { from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/*', to: 'assets/[name][ext]' },
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/fonts/*',
                to: 'assets/fonts/[name][ext]',
            },
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/shaders/*',
                to: 'assets/shaders/[name][ext]',
            },
            { from: path.join(__dirname, 'public') },
        ],
    },
    html: {
        template: './index.html',
    },
    server: {
        port: 8443,
        compress: true,
    },
    dev: {
        hmr: true,
    },
    performance: {
        // Configure Rsbuild's native bundle analyzer
        bundleAnalyze:
            process.env.BUNDLE_ANALYZE === 'true'
                ? {
                      analyzerMode: 'server',
                      analyzerHost: 'localhost',
                      analyzerPort: 8888,
                      openAnalyzer: true,
                      generateStatsFile: true,
                      statsFilename: 'stats.json',
                  }
                : undefined,
    },
    tools: {
        rspack: {
            plugins: [],
            resolve: {},
            module: {
                rules: [
                    {
                        test: /\.xml$/,
                        exclude: /node_modules/,
                        use: 'raw-loader',
                    },
                ],
            },
        },
    },
});
: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/_common/base/server_time.ts'),
            '_common/utility
            '@deriv/api': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            // Both applications must observe the same MobX state and React runtime.
            mobx: path.resolve(__dirname, './node_modules/mobx'),
            'mobx-react-lite': path.resolve(__dirname, './node_modules/mobx-react-lite'),
        },
    },
    output: {
        copy: [
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/*',
                to: 'js/smartcharts/[name][ext]',
                globOptions: {
                    ignore: ['**/*.LICENSE.txt'],
                },
            },
            { from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/*', to: 'assets/[name][ext]' },
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/fonts/*',
                to: 'assets/fonts/[name][ext]',
            },
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/shaders/*',
                to: 'assets/shaders/[name][ext]',
            },
            { from: path.join(__dirname, 'public') },
        ],
    },
    html: {
        template: './index.html',
    },
    server: {
        port: 8443,
        compress: true,
    },
    dev: {
        hmr: true,
    },
    performance: {
        // Configure Rsbuild's native bundle analyzer
        bundleAnalyze:
            process.env.BUNDLE_ANALYZE === 'true'
                ? {
                      analyzerMode: 'server',
                      analyzerHost: 'localhost',
                      analyzerPort: 8888,
                      openAnalyzer: true,
                      generateStatsFile: true,
                      statsFilename: 'stats.json',
                  }
                : undefined,
    },
    tools: {
        rspack: {
            plugins: [],
            resolve: {},
            module: {
                rules: [
                    {
                        test: /\.xml$/,
                        exclude: /node_modules/,
                        use: 'raw-loader',
                    },
                ],
            },
        },
    },
});
: path.resolve(__dirname, './vendor/dtrader-template/packages/core/src/_common/utility.js'),
            _common: path.resolve(__dirname, './vendor/dtrader-template/packages/core/src/_common'),
            'Services': path.resolve(__dirname, './vendor/dtrader-template/packages/core/src/Services'),
            'Constants/ui
            '@deriv/api': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            // Both applications must observe the same MobX state and React runtime.
            mobx: path.resolve(__dirname, './node_modules/mobx'),
            'mobx-react-lite': path.resolve(__dirname, './node_modules/mobx-react-lite'),
        },
    },
    output: {
        copy: [
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/*',
                to: 'js/smartcharts/[name][ext]',
                globOptions: {
                    ignore: ['**/*.LICENSE.txt'],
                },
            },
            { from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/*', to: 'assets/[name][ext]' },
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/fonts/*',
                to: 'assets/fonts/[name][ext]',
            },
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/shaders/*',
                to: 'assets/shaders/[name][ext]',
            },
            { from: path.join(__dirname, 'public') },
        ],
    },
    html: {
        template: './index.html',
    },
    server: {
        port: 8443,
        compress: true,
    },
    dev: {
        hmr: true,
    },
    performance: {
        // Configure Rsbuild's native bundle analyzer
        bundleAnalyze:
            process.env.BUNDLE_ANALYZE === 'true'
                ? {
                      analyzerMode: 'server',
                      analyzerHost: 'localhost',
                      analyzerPort: 8888,
                      openAnalyzer: true,
                      generateStatsFile: true,
                      statsFilename: 'stats.json',
                  }
                : undefined,
    },
    tools: {
        rspack: {
            plugins: [],
            resolve: {},
            module: {
                rules: [
                    {
                        test: /\.xml$/,
                        exclude: /node_modules/,
                        use: 'raw-loader',
                    },
                ],
            },
        },
    },
});
: path.resolve(__dirname, './vendor/dtrader-template/packages/core/src/Constants/ui'),
            Constants: path.resolve(__dirname, './vendor/dtrader-template/packages/reports/src/Constants'),
            Utils: path.resolve(__dirname, './vendor/dtrader-template/packages/core/src/Utils'),
            AppV2: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/AppV2'),
            Assets: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Assets'),
            Fonts: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/fonts'),
            Images: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/images'),
            Modules: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Modules'),
            Sass: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/sass'),
            Stores: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Stores'),
            Translations: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/translations'),
            Types: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Types'),
            // Official Deriv DTrader workspace (pinned Git submodule).
            '@deriv/api': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            // Both applications must observe the same MobX state and React runtime.
            mobx: path.resolve(__dirname, './node_modules/mobx'),
            'mobx-react-lite': path.resolve(__dirname, './node_modules/mobx-react-lite'),
        },
    },
    output: {
        copy: [
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/*',
                to: 'js/smartcharts/[name][ext]',
                globOptions: {
                    ignore: ['**/*.LICENSE.txt'],
                },
            },
            { from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/*', to: 'assets/[name][ext]' },
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/fonts/*',
                to: 'assets/fonts/[name][ext]',
            },
            {
                from: 'node_modules/@deriv-com/smartcharts-champion/dist/assets/shaders/*',
                to: 'assets/shaders/[name][ext]',
            },
            { from: path.join(__dirname, 'public') },
        ],
    },
    html: {
        template: './index.html',
    },
    server: {
        port: 8443,
        compress: true,
    },
    dev: {
        hmr: true,
    },
    performance: {
        // Configure Rsbuild's native bundle analyzer
        bundleAnalyze:
            process.env.BUNDLE_ANALYZE === 'true'
                ? {
                      analyzerMode: 'server',
                      analyzerHost: 'localhost',
                      analyzerPort: 8888,
                      openAnalyzer: true,
                      generateStatsFile: true,
                      statsFilename: 'stats.json',
                  }
                : undefined,
    },
    tools: {
        rspack: {
            plugins: [],
            resolve: {},
            module: {
                rules: [
                    {
                        test: /\.xml$/,
                        exclude: /node_modules/,
                        use: 'raw-loader',
                    },
                ],
            },
        },
    },
});
