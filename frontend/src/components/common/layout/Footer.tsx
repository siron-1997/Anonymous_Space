import React from "react";
import { snsList } from "@/data/sns-list";
import s from "./Layout.module.css"

type Props = {
    isLocked: boolean;
}

const Footer: React.FC<Props> = ({ isLocked }) => {
    const iconSize = 40;

    return (
        <footer className={`fixed-bottom w-100 z-3 ${s.footer} ${isLocked ? s.footer_lock : s.footer_unlock}`}>
            <div className="container d-flex justify-content-between h-100">
                <div className="d-flex justify-content-center align-items-center">
                    <small className="text-light">&copy; 2024 Anonymouse Space</small>
                </div>
                <div className="d-flex justify-content-center align-items-center">
                    <ul className={`d-flex gap-3 p-0 m-0 ${s.sns_list}`}>
                        {snsList.map((item, i) => (
                            <li key={i}>
                                <a href={item.url}>
                                    <img src={item.image} alt={item.alt} width={iconSize} height={iconSize} />
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </footer>
    );
}

export default Footer;