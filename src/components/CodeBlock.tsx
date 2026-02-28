import { useState, useCallback } from 'react';

interface CodeBlockProps {
    code: string;
    language?: string;
}

const kotlinKeywords = [
    'val', 'var', 'fun', 'class', 'interface', 'object', 'companion', 'data',
    'sealed', 'abstract', 'open', 'override', 'private', 'public', 'internal',
    'protected', 'lateinit', 'suspend', 'inline', 'noinline', 'crossinline',
    'reified', 'in', 'out', 'where', 'by', 'init', 'constructor',
    'if', 'else', 'when', 'for', 'while', 'do', 'return', 'break', 'continue',
    'throw', 'try', 'catch', 'finally', 'true', 'false', 'null', 'is', 'as',
    'package', 'import', 'const', 'typealias', 'vararg', 'expect', 'actual',
    'it'
];

const kotlinFunctions = [
    'remember', 'mutableStateOf', 'mutableState', 'rememberAnimatedVectorPainter',
    'animatedVectorResource'
];

const kotlinTypes = [
    'Int', 'Long', 'Short', 'Byte', 'Float', 'Double', 'Boolean', 'Char',
    'String', 'Unit', 'Nothing', 'Any', 'List', 'Map', 'Set', 'Array',
    'AnimatedImageVector', 'Icon', 'IconButton', 'Row', 'Switch',
    'Alignment', 'MutableState', 'Painter', 'State', 'Composable'
];

const kotlinObjects = ['R'];

function highlightKotlin(code: string): string {
    // Create a placeholder map to protect already-highlighted spans
    const placeholders: string[] = [];
    let placeholderIndex = 0;

    function protect(match: string): string {
        placeholders.push(match);
        return `__PLACEHOLDER_${placeholderIndex++}__`;
    }

    function restore(html: string): string {
        return html.replace(/__PLACEHOLDER_(\d+)__/g, (_, i) => placeholders[parseInt(i)]);
    }

    let html = code
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    // Strings - protect first
    html = html.replace(/("(?:[^"\\]|\\.)*")/g, protect);

    // Comments - protect
    html = html.replace(/(\/\/.*$)/gm, protect);

    // Annotations - protect
    html = html.replace(/(@\w+)/g, protect);

    // Object references like R.drawable
    kotlinObjects.forEach(obj => {
        const regex = new RegExp(`\\b(${obj})(\\.)`, 'g');
        html = html.replace(regex, '<span class="token object">$1</span>$2');
    });

    // Function calls from our list
    kotlinFunctions.forEach(fn => {
        const regex = new RegExp(`\\b(${fn})(\\s*\\()`, 'g');
        html = html.replace(regex, '<span class="token function">$1</span>$2');
    });

    // Other function calls (words followed by parenthesis that aren't already wrapped)
    html = html.replace(/(\w+)(\s*\()/g, (match, word, paren) => {
        if (word.startsWith('__PLACEHOLDER')) return match;
        return `<span class="token function">${word}</span>${paren}`;
    });

    // Types
    kotlinTypes.forEach(type => {
        const regex = new RegExp(`\\b(${type})\\b`, 'g');
        html = html.replace(regex, '<span class="token type">$1</span>');
    });

    // Keywords
    kotlinKeywords.forEach(keyword => {
        const regex = new RegExp(`\\b(${keyword})\\b`, 'g');
        html = html.replace(regex, '<span class="token keyword">$1</span>');
    });

    // Numbers
    html = html.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="token number">$1</span>');

    return restore(html);
}

export default function CodeBlock({ code, language = 'kotlin' }: CodeBlockProps) {
    const [copied, setCopied] = useState(false);

    const handleCopy = useCallback(async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    }, [code]);

    const highlightedCode = language === 'kotlin' ? highlightKotlin(code) : code
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    return (
        <div className="code-block">
            <div className="code-block-header">
                <span className="code-language">{language}</span>
                <button className="copy-btn" onClick={handleCopy}>
                    <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                        {copied ? 'check' : 'content_copy'}
                    </span>
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
            </div>
            <pre className="code-pre">
                <code dangerouslySetInnerHTML={{ __html: highlightedCode }} />
            </pre>
        </div>
    );
}
