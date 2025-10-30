import './logo.css';

type LogoProps = {
    size?: number;
}

export function Logo(props: LogoProps) {
    return (
        <div className="logo">
            <div className="logo-image-wrapper">
                <img src="/lightbulb.svg" className="logo-image" alt="Unbait Logo"/>
            </div>
            <span className="logo-text">unb<span style={{color: "#FFE45E"}}>ai</span>t</span>
        </div>
    );
}