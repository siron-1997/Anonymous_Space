import React from "react";
import Header from "./Header";
import Footer from "./Footer";

type Props = {
    children: any;
    isLocked: boolean;
}

const Layout: React.FC<Props> = ({ children, isLocked }) => {
    return (
        <>
            <Header isLocked={isLocked} />
            <main>{children}</main>
            <Footer isLocked={isLocked} />
        </>
    );
}

export default Layout;