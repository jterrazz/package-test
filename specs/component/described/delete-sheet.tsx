import { useState } from 'react';

/** An alertdialog described by its consequence, which a checkbox in it changes. */
export function DeleteSheet() {
    const [keep, setKeep] = useState(false);

    return (
        <div aria-describedby="sheet-consequence" aria-labelledby="sheet-title" role="alertdialog">
            <h2 id="sheet-title">Delete machine?</h2>
            <p id="sheet-consequence">
                {keep
                    ? 'Its disk is erased; its snapshots are kept.'
                    : 'Its disk and its snapshots are erased.'}
            </p>
            <label>
                <input
                    checked={keep}
                    onChange={(event) => {
                        setKeep(event.target.checked);
                    }}
                    type="checkbox"
                />
                Keep snapshots
            </label>
        </div>
    );
}
