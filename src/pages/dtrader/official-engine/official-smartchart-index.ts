import { getUrlBase } from '@deriv/shared';
import '../../../../vendor/dtrader-template/node_modules/@deriv-com/smartcharts-champion/dist/smartcharts.css';
// @ts-expect-error The pinned SmartCharts package ships a runtime bundle without TypeScript declarations.
import {
    setSmartChartsPublicPath,
    SmartChart,
    ChartTitle,
    ChartSize,
    ChartMode,
    DrawTools,
    Share,
    StudyLegend,
    Views,
    ToolbarWidget,
    FastMarker,
    RawMarker,
} from '../../../../vendor/dtrader-template/node_modules/@deriv-com/smartcharts-champion';

// Keep the official DTrader chart assets separate from TradeGrind's existing
// chart package so neither application's version overwrites the other's files.
setSmartChartsPublicPath(getUrlBase('/js/dtrader-smartcharts/'));

export {
    SmartChart,
    ChartTitle,
    ChartSize,
    ChartMode,
    DrawTools,
    Share,
    StudyLegend,
    Views,
    ToolbarWidget,
    FastMarker,
    RawMarker,
};
