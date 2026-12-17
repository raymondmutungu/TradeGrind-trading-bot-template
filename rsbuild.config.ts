import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';
import { pluginSass } from '@rsbuild/plugin-sass';
import { pluginBasicSsl } from './scripts/rsbuild-plugin-basic-ssl';

const path = require('path');

const officialSassResources = [
    'packages/shared/src/styles/constants/layout.scss',
    'packages/shared/src/styles/mixins.scss',
    'packages/shared/src/styles/fonts.scss',
    'packages/shared/src/styles/inline-icons.scss',
    'packages/shared/src/styles/devices.scss',
]
    .map(resource => `@import "${path.resolve(__dirname, 'vendor/dtrader-template', resource).replace(/\\\\/g, '/') }";`)
    .join('\n');

export default defineConfig({
    plugins: [
        pluginSass({
            sassLoaderOptions: {
                sourceMap: true,
                sassOptions: {
                    // includePaths: [path.resolve(__dirname, 'src')],
                },
                additionalData: (content, loaderContext) => {
                    const resourcePath = String(loaderContext.resourcePath || '').replace(/\\\\/g, '/');
                    if (!resourcePath.includes('/vendor/dtrader-template/packages/')) return content;
                    // Prevent recursively injecting the shared Sass bundle into its own source files.
                    if (resourcePath.includes('/vendor/dtrader-template/packages/shared/src/styles/')) return content;
                    return `${officialSassResources}\n${content}`;
                },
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

            // Redirect the official core socket singleton to TradeGrind's API session.
            '_common/base/socket_base$': path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/shared-binary-socket-bridge.ts'
            ),
            '_common/base/server_time$': path.resolve(
                __dirname,
                './vendor/dtrader-template/packages/trader/src/_common/base/server_time.ts'
            ),
            '_common/utility$': path.resolve(__dirname, './vendor/dtrader-template/packages/core/src/_common/utility.js'),
            '_common/components': path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/_common/components'),
            '_common/utils': path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/_common/utils'),
            _common: path.resolve(__dirname, './vendor/dtrader-template/packages/core/src/_common'),

            // Package-local aliases used by the official core, trader and reports sources.
            Services: path.resolve(__dirname, './vendor/dtrader-template/packages/core/src/Services'),
            'Constants/ui$': path.resolve(__dirname, './vendor/dtrader-template/packages/core/src/Constants/ui'),
            Constants: path.resolve(__dirname, './vendor/dtrader-template/packages/reports/src/Constants'),
            Components: path.resolve(__dirname, './vendor/dtrader-template/packages/reports/src/Components'),
            Containers: path.resolve(__dirname, './vendor/dtrader-template/packages/reports/src/Containers'),
            'Stores/useReportsStores$': path.resolve(__dirname, './vendor/dtrader-template/packages/reports/src/Stores/useReportsStores'),
            Utils: path.resolve(__dirname, './vendor/dtrader-template/packages/core/src/Utils'),
            'AppV2/Components/AccountHeader': path.resolve(__dirname, './src/pages/dtrader/official-engine/official-account-header-stub.tsx'),
            'AppV2/Components/Layout/Sidebar/sidebar': path.resolve(__dirname, './src/pages/dtrader/official-engine/official-sidebar-stub.tsx'),
            'Modules/SmartChart$': path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-smartchart-index.ts'
            ),
            AppV2: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/AppV2'),
            Assets: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Assets'),
            Fonts: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/fonts'),
            Images: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/images'),
            Modules: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Modules'),
            Sass: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/sass'),
            Stores: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Stores'),
            Translations: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/translations'),
            Types: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Types'),

            // Resolve official workspace roots and subpaths explicitly.
            '@deriv/api-v2$': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api-v2/': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api$': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/api/': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components$': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/components/': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core$': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/core/': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports$': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/reports/': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared$': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/shared/': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores$': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/stores/': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader$': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/trader/': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils$': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            '@deriv/utils/': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),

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
            {
                // Copy the official SmartCharts async chunks and emitted raster/SVG assets.
                // Current 1.x packages emit these files at the dist root as *.smartcharts.*.
                from: 'vendor/dtrader-template/node_modules/@deriv-com/smartcharts-champion/dist/*.smartcharts.*',
                to: 'js/dtrader-smartcharts/[name][ext]',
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
: path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-account-header-stub.tsx'
            ),
            'AppV2/Components/Layout/Sidebar/sidebar
                __dirname,
                './src/pages/dtrader/official-engine/official-sidebar-stub.tsx'
            ),
            'Modules/SmartChart$': path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-smartchart-index.ts'
            ),
            AppV2: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/AppV2'),
            Assets: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Assets'),
            Fonts: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/fonts'),
            Images: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/images'),
            Modules: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Modules'),
            Sass: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/sass'),
            Stores: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Stores'),
            Translations: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/translations'),
            Types: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Types'),

            // Resolve official workspace roots and subpaths explicitly.
            '@deriv/api-v2$': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api-v2/': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api$': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/api/': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components$': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/components/': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core$': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/core/': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports$': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/reports/': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared$': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/shared/': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores$': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/stores/': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader$': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/trader/': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils$': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            '@deriv/utils/': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),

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
            {
                // Copy the official SmartCharts async chunks and emitted raster/SVG assets.
                // Current 1.x packages emit these files at the dist root as *.smartcharts.*.
                from: 'vendor/dtrader-template/node_modules/@deriv-com/smartcharts-champion/dist/*.smartcharts.*',
                to: 'js/dtrader-smartcharts/[name][ext]',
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
: path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-sidebar-stub.tsx'
            ),
            'Modules/SmartChart$': path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-smartchart-index.ts'
            ),
            AppV2: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/AppV2'),
            Assets: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Assets'),
            Fonts: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/fonts'),
            Images: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/images'),
            Modules: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Modules'),
            Sass: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/sass'),
            Stores: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Stores'),
            Translations: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/translations'),
            Types: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Types'),

            // Resolve official workspace roots and subpaths explicitly.
            '@deriv/api-v2$': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api-v2/': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api$': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/api/': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components$': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/components/': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core$': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/core/': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports$': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/reports/': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared$': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/shared/': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores$': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/stores/': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader$': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/trader/': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils$': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            '@deriv/utils/': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),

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
            {
                // Copy the official SmartCharts async chunks and emitted raster/SVG assets.
                // Current 1.x packages emit these files at the dist root as *.smartcharts.*.
                from: 'vendor/dtrader-template/node_modules/@deriv-com/smartcharts-champion/dist/*.smartcharts.*',
                to: 'js/dtrader-smartcharts/[name][ext]',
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
: path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-account-header-stub.tsx'
            ),
            'AppV2/Components/Layout/Sidebar/sidebar
            'Modules/SmartChart$': path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-smartchart-index.ts'
            ),
            AppV2: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/AppV2'),
            Assets: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Assets'),
            Fonts: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/fonts'),
            Images: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/images'),
            Modules: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Modules'),
            Sass: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/sass'),
            Stores: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Stores'),
            Translations: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/translations'),
            Types: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Types'),

            // Resolve official workspace roots and subpaths explicitly.
            '@deriv/api-v2$': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api-v2/': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api$': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/api/': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components$': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/components/': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core$': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/core/': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports$': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/reports/': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared$': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/shared/': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores$': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/stores/': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader$': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/trader/': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils$': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            '@deriv/utils/': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),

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
            {
                // Copy the official SmartCharts async chunks and emitted raster/SVG assets.
                // Current 1.x packages emit these files at the dist root as *.smartcharts.*.
                from: 'vendor/dtrader-template/node_modules/@deriv-com/smartcharts-champion/dist/*.smartcharts.*',
                to: 'js/dtrader-smartcharts/[name][ext]',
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
: path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-account-header-stub.tsx'
            ),
            'AppV2/Components/Layout/Sidebar/sidebar
                __dirname,
                './src/pages/dtrader/official-engine/official-sidebar-stub.tsx'
            ),
            'Modules/SmartChart$': path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-smartchart-index.ts'
            ),
            AppV2: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/AppV2'),
            Assets: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Assets'),
            Fonts: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/fonts'),
            Images: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/images'),
            Modules: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Modules'),
            Sass: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/sass'),
            Stores: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Stores'),
            Translations: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/translations'),
            Types: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Types'),

            // Resolve official workspace roots and subpaths explicitly.
            '@deriv/api-v2$': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api-v2/': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api$': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/api/': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components$': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/components/': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core$': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/core/': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports$': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/reports/': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared$': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/shared/': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores$': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/stores/': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader$': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/trader/': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils$': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            '@deriv/utils/': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),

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
            {
                // Copy the official SmartCharts async chunks and emitted raster/SVG assets.
                // Current 1.x packages emit these files at the dist root as *.smartcharts.*.
                from: 'vendor/dtrader-template/node_modules/@deriv-com/smartcharts-champion/dist/*.smartcharts.*',
                to: 'js/dtrader-smartcharts/[name][ext]',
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
: path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-sidebar-stub.tsx'
            ),
            'Modules/SmartChart$': path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-smartchart-index.ts'
            ),
            AppV2: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/AppV2'),
            Assets: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Assets'),
            Fonts: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/fonts'),
            Images: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/images'),
            Modules: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Modules'),
            Sass: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/sass'),
            Stores: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Stores'),
            Translations: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/translations'),
            Types: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Types'),

            // Resolve official workspace roots and subpaths explicitly.
            '@deriv/api-v2$': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api-v2/': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api$': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/api/': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components$': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/components/': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core$': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/core/': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports$': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/reports/': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared$': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/shared/': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores$': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/stores/': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader$': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/trader/': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils$': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            '@deriv/utils/': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),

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
            {
                // Copy the official SmartCharts async chunks and emitted raster/SVG assets.
                // Current 1.x packages emit these files at the dist root as *.smartcharts.*.
                from: 'vendor/dtrader-template/node_modules/@deriv-com/smartcharts-champion/dist/*.smartcharts.*',
                to: 'js/dtrader-smartcharts/[name][ext]',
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
: path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-sidebar-stub.tsx'
            ),
            'Modules/SmartChart$': path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-smartchart-index.ts'
            ),
            AppV2: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/AppV2'),
            Assets: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Assets'),
            Fonts: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/fonts'),
            Images: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/images'),
            Modules: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Modules'),
            Sass: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/sass'),
            Stores: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Stores'),
            Translations: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/translations'),
            Types: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Types'),

            // Resolve official workspace roots and subpaths explicitly.
            '@deriv/api-v2$': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api-v2/': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api$': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/api/': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components$': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/components/': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core$': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/core/': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports$': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/reports/': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared$': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/shared/': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores$': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/stores/': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader$': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/trader/': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils$': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            '@deriv/utils/': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),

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
            {
                // Copy the official SmartCharts async chunks and emitted raster/SVG assets.
                // Current 1.x packages emit these files at the dist root as *.smartcharts.*.
                from: 'vendor/dtrader-template/node_modules/@deriv-com/smartcharts-champion/dist/*.smartcharts.*',
                to: 'js/dtrader-smartcharts/[name][ext]',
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
: path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-account-header-stub.tsx'
            ),
            'AppV2/Components/Layout/Sidebar/sidebar
                __dirname,
                './src/pages/dtrader/official-engine/official-sidebar-stub.tsx'
            ),
            'Modules/SmartChart$': path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-smartchart-index.ts'
            ),
            AppV2: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/AppV2'),
            Assets: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Assets'),
            Fonts: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/fonts'),
            Images: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/images'),
            Modules: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Modules'),
            Sass: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/sass'),
            Stores: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Stores'),
            Translations: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/translations'),
            Types: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Types'),

            // Resolve official workspace roots and subpaths explicitly.
            '@deriv/api-v2$': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api-v2/': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api$': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/api/': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components$': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/components/': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core$': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/core/': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports$': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/reports/': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared$': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/shared/': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores$': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/stores/': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader$': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/trader/': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils$': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            '@deriv/utils/': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),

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
            {
                // Copy the official SmartCharts async chunks and emitted raster/SVG assets.
                // Current 1.x packages emit these files at the dist root as *.smartcharts.*.
                from: 'vendor/dtrader-template/node_modules/@deriv-com/smartcharts-champion/dist/*.smartcharts.*',
                to: 'js/dtrader-smartcharts/[name][ext]',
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
: path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-sidebar-stub.tsx'
            ),
            'Modules/SmartChart$': path.resolve(
                __dirname,
                './src/pages/dtrader/official-engine/official-smartchart-index.ts'
            ),
            AppV2: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/AppV2'),
            Assets: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Assets'),
            Fonts: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/fonts'),
            Images: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/images'),
            Modules: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Modules'),
            Sass: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/sass'),
            Stores: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Stores'),
            Translations: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/public/translations'),
            Types: path.resolve(__dirname, './vendor/dtrader-template/packages/trader/src/Types'),

            // Resolve official workspace roots and subpaths explicitly.
            '@deriv/api-v2$': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api-v2/': path.resolve(__dirname, './vendor/dtrader-template/packages/api-v2'),
            '@deriv/api$': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/api/': path.resolve(__dirname, './vendor/dtrader-template/packages/api'),
            '@deriv/components$': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/components/': path.resolve(__dirname, './vendor/dtrader-template/packages/components'),
            '@deriv/core$': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/core/': path.resolve(__dirname, './vendor/dtrader-template/packages/core'),
            '@deriv/reports$': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/reports/': path.resolve(__dirname, './vendor/dtrader-template/packages/reports'),
            '@deriv/shared$': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/shared/': path.resolve(__dirname, './vendor/dtrader-template/packages/shared'),
            '@deriv/stores$': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/stores/': path.resolve(__dirname, './vendor/dtrader-template/packages/stores'),
            '@deriv/trader$': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/trader/': path.resolve(__dirname, './vendor/dtrader-template/packages/trader'),
            '@deriv/utils$': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),
            '@deriv/utils/': path.resolve(__dirname, './vendor/dtrader-template/packages/utils'),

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
            {
                // Copy the official SmartCharts async chunks and emitted raster/SVG assets.
                // Current 1.x packages emit these files at the dist root as *.smartcharts.*.
                from: 'vendor/dtrader-template/node_modules/@deriv-com/smartcharts-champion/dist/*.smartcharts.*',
                to: 'js/dtrader-smartcharts/[name][ext]',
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
