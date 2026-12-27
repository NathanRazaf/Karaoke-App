// One real input that only looks like six boxes, so typing, deleting, pasting and the iPhone keyboard
// all work as usual. The boxes are its background, see .code-input in App.css.
function CodeInput({ value, onChange, ...props }) {
    return (
        <div className="code-input-frame">
            <input
                {...props}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className="code-input"
                value={value}
                // No maxLength: it would cut a pasted "482 913" before the space is removed
                onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
        </div>
    );
}

export default CodeInput;
