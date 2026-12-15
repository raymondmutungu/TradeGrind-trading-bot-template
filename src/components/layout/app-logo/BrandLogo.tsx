type TBrandLogoProps = {
    width?: number;
    height?: number;
    fill?: string;
    className?: string;
};

export const BrandLogo = ({
    width = 32,
    height = 32,
    className = ''
}: TBrandLogoProps) => (
    <img
        src="/assets/images/image_520c0b7c.jpg"
        alt="TradeGrind"
        width={width}
        height={height}
        className={className}
        style={{ display: 'block', objectFit: 'contain', borderRadius: 6 }}
    />
);
