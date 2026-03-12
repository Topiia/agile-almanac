/**
 * TailwindTest Component
 * Use this component to verify Tailwind CSS is working correctly.
 * Add <TailwindTest /> to any page to see the verification panel.
 */

const TailwindTest = () => {
    return (
        <div className="fixed bottom-4 right-4 z-50 p-6 bg-red-500 text-white rounded-xl shadow-xl max-w-sm">
            <h3 className="text-lg font-bold mb-2">✅ Tailwind CSS Working!</h3>
            <p className="text-sm opacity-90 mb-4">
                If you see a red box with white text, Tailwind is configured correctly.
            </p>
            <div className="flex gap-2 flex-wrap">
                <span className="px-2 py-1 bg-blue-600 rounded text-xs">Blue</span>
                <span className="px-2 py-1 bg-green-600 rounded text-xs">Green</span>
                <span className="px-2 py-1 bg-yellow-500 text-black rounded text-xs">Yellow</span>
                <span className="px-2 py-1 bg-purple-600 rounded text-xs">Purple</span>
            </div>
            <div className="mt-4 p-3 bg-white/20 rounded-lg backdrop-blur">
                <p className="text-xs">Theme Variables Test:</p>
                <div className="flex gap-2 mt-2">
                    <div className="w-6 h-6 bg-background rounded border border-white/30" title="bg-background" />
                    <div className="w-6 h-6 bg-primary rounded" title="bg-primary" />
                    <div className="w-6 h-6 bg-secondary rounded" title="bg-secondary" />
                    <div className="w-6 h-6 bg-accent rounded" title="bg-accent" />
                </div>
            </div>
        </div>
    );
};

export default TailwindTest;
