import { useState } from 'react';

/** A destructive button that asks first, in an alertdialog named by its title. */
export function ConfirmSheet() {
    const [asking, setAsking] = useState(false);

    return (
        <main>
            <button
                onClick={() => {
                    setAsking(true);
                }}
                type="button"
            >
                Delete machine
            </button>
            {asking ? (
                <div aria-labelledby="sheet-title" role="alertdialog">
                    <h2 id="sheet-title">Delete machine?</h2>
                    <button
                        onClick={() => {
                            setAsking(false);
                        }}
                        type="button"
                    >
                        Cancel
                    </button>
                </div>
            ) : null}
        </main>
    );
}
