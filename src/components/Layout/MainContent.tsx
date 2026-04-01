import React from "react";

interface MainContentProps {
    children: React.ReactNode;
}

export const MainContent: React.FC<MainContentProps> = ({ children }) => {
    return (
        <div className="flex-1 h-screen flex flex-col min-w-0 bg-slate-50/50">
            {children}
        </div>
    );
};
