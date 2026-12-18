import React from 'react';
import PropTypes from 'prop-types';
import ErrorComponent from './index';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    componentDidCatch = (error, info) => {
        console.error('[TradeGrind ErrorBoundary] Unhandled application error:', error, info);
        if (window.TrackJS) window.TrackJS.console.log(this.props.root_store);
        this.setState({ hasError: true, error, info });
    };

    render = () => {
        if (!this.state.hasError) return this.props.children;
        const isPreview = window.location.hostname === 'tradegrind-dtrader-pr41-preview.onrender.com';
        const diagnostic = this.state.error?.stack || this.state.error?.message || String(this.state.error || 'Unknown render error');
        return (
            <>
                <ErrorComponent should_show_refresh={true} />
                {isPreview && (
                    <pre data-testid='tg-preview-error-diagnostic' style={{ position: 'fixed', zIndex: 100000, left: 8, right: 8, bottom: 8, maxHeight: '40vh', overflow: 'auto', padding: 12, background: '#fff', color: '#8b0000', border: '1px solid #8b0000', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12 }}>
                        {diagnostic}
                        {this.state.info?.componentStack ? '\n\nComponent stack:' + this.state.info.componentStack : ''}
                    </pre>
                )}
            </>
        );
    };
}

ErrorBoundary.propTypes = {
    root_store: PropTypes.object,
    children: PropTypes.oneOfType([PropTypes.string, PropTypes.arrayOf(PropTypes.node), PropTypes.node]),
};

export default ErrorBoundary;