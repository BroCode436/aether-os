import React, { useState } from 'react';
import { Delete, History, Trash2 } from 'lucide-react';
import { WindowInstance } from '../../types/os';
import styles from './Calculator.module.css';

interface CalculatorProps {
  win: WindowInstance;
}

/** Safe recursive-descent math expression evaluator (no eval/Function). */
function evaluateExpression(expr: string): number {
  const sanitized = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, String(Math.PI))
    .replace(/\be\b/g, String(Math.E));

  let pos = 0;

  const peek = () => sanitized[pos] ?? '';
  const skipWs = () => {
    while (pos < sanitized.length && /\s/.test(sanitized[pos])) pos++;
  };

  function parseExpression(): number {
    let val = parseTerm();
    while (true) {
      skipWs();
      const ch = peek();
      if (ch === '+') {
        pos++;
        val += parseTerm();
      } else if (ch === '-') {
        pos++;
        val -= parseTerm();
      } else {
        break;
      }
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (true) {
      skipWs();
      const ch = peek();
      if (ch === '*') {
        pos++;
        val *= parsePower();
      } else if (ch === '/') {
        pos++;
        const denom = parsePower();
        if (denom === 0) throw new Error('Divide by zero');
        val /= denom;
      } else if (ch === '%') {
        pos++;
        val %= parsePower();
      } else {
        break;
      }
    }
    return val;
  }

  function parsePower(): number {
    const base = parseUnary();
    skipWs();
    if (peek() === '^') {
      pos++;
      return Math.pow(base, parsePower());
    }
    return base;
  }

  function parseUnary(): number {
    skipWs();
    if (peek() === '-') {
      pos++;
      return -parseUnary();
    }
    if (peek() === '+') {
      pos++;
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    skipWs();
    if (peek() === '(') {
      pos++;
      const val = parseExpression();
      skipWs();
      if (peek() === ')') pos++;
      return val;
    }

    // Function calls like sin(x), cos(x), sqrt(x), log(x), ln(x)
    const fnMatch = /^[a-z]+/i.exec(sanitized.slice(pos));
    if (fnMatch) {
      const fn = fnMatch[0].toLowerCase();
      pos += fn.length;
      skipWs();
      if (peek() === '(') {
        pos++;
        const arg = parseExpression();
        skipWs();
        if (peek() === ')') pos++;
        switch (fn) {
          case 'sin':
            return Math.sin((arg * Math.PI) / 180);
          case 'cos':
            return Math.cos((arg * Math.PI) / 180);
          case 'tan':
            return Math.tan((arg * Math.PI) / 180);
          case 'sqrt':
            return Math.sqrt(arg);
          case 'log':
            return Math.log10(arg);
          case 'ln':
            return Math.log(arg);
          default:
            throw new Error('Unknown fn');
        }
      }
    }

    const numMatch = /^\d+(\.\d+)?/.exec(sanitized.slice(pos));
    if (!numMatch) throw new Error('Invalid syntax');
    pos += numMatch[0].length;
    return parseFloat(numMatch[0]);
  }

  const result = parseExpression();
  skipWs();
  if (pos < sanitized.length || !Number.isFinite(result)) {
    throw new Error('Invalid expression');
  }
  return Math.round(result * 1e10) / 1e10;
}

export const Calculator: React.FC<CalculatorProps> = () => {
  const [expression, setExpression] = useState('');
  const [display, setDisplay] = useState('0');
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [scientific, setScientific] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<Array<{ expr: string; res: string }>>([]);

  const appendToken = (token: string) => {
    const isOp = ['+', '-', '×', '÷', '^', '%'].includes(token);
    if (justEvaluated) {
      if (isOp) {
        setExpression(display + token);
        setDisplay(display + token);
      } else {
        setExpression(token);
        setDisplay(token);
      }
      setJustEvaluated(false);
      return;
    }

    const next = expression === '' && display === '0' && !isOp && token !== '.' ? token : expression + token;
    setExpression(next);
    setDisplay(next || '0');
  };

  const handleClear = () => {
    setExpression('');
    setDisplay('0');
    setJustEvaluated(false);
  };

  const handleBackspace = () => {
    if (justEvaluated) {
      handleClear();
      return;
    }
    const next = expression.slice(0, -1);
    setExpression(next);
    setDisplay(next || '0');
  };

  const handleNegate = () => {
    const target = expression || display;
    if (!target || target === '0') return;
    if (target.startsWith('-')) {
      const next = target.slice(1);
      setExpression(next);
      setDisplay(next || '0');
    } else {
      const next = '-' + target;
      setExpression(next);
      setDisplay(next);
    }
    setJustEvaluated(false);
  };

  const handlePercent = () => {
    try {
      const val = evaluateExpression(expression || display) / 100;
      const str = String(val);
      setExpression(str);
      setDisplay(str);
      setJustEvaluated(true);
    } catch {
      setDisplay('Error');
    }
  };

  const handleEvaluate = () => {
    const target = expression || display;
    if (!target) return;
    try {
      const result = evaluateExpression(target);
      const resStr = String(result);
      setHistory((prev) => [{ expr: target, res: resStr }, ...prev].slice(0, 30));
      setDisplay(resStr);
      setExpression(resStr);
      setJustEvaluated(true);
    } catch {
      setDisplay('Error');
      setJustEvaluated(true);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      appendToken(e.key);
    } else if (e.key === '.') {
      e.preventDefault();
      appendToken('.');
    } else if (e.key === '+') {
      e.preventDefault();
      appendToken('+');
    } else if (e.key === '-') {
      e.preventDefault();
      appendToken('-');
    } else if (e.key === '*') {
      e.preventDefault();
      appendToken('×');
    } else if (e.key === '/') {
      e.preventDefault();
      appendToken('÷');
    } else if (e.key === '^') {
      e.preventDefault();
      appendToken('^');
    } else if (e.key === '(' || e.key === ')') {
      e.preventDefault();
      appendToken(e.key);
    } else if (e.key === '%') {
      e.preventDefault();
      handlePercent();
    } else if (e.key === 'Enter' || e.key === '=') {
      e.preventDefault();
      handleEvaluate();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      handleBackspace();
    } else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') {
      e.preventDefault();
      handleClear();
    }
  };

  return (
    <div className={styles.calc} tabIndex={0} onKeyDown={handleKeyDown}>
      <div className={styles.header}>
        <div className={styles.modeToggle}>
          <button
            type="button"
            className={`${styles.modeBtn} ${!scientific ? styles.active : ''}`}
            onClick={() => setScientific(false)}
          >
            Standard
          </button>
          <button
            type="button"
            className={`${styles.modeBtn} ${scientific ? styles.active : ''}`}
            onClick={() => setScientific(true)}
          >
            Scientific
          </button>
        </div>
        <button
          type="button"
          className={`${styles.histBtn} ${historyOpen ? styles.active : ''}`}
          title="Calculation History"
          onClick={() => setHistoryOpen((v) => !v)}
        >
          <History size={15} />
        </button>
      </div>

      <div className={styles.display}>
        <div className={styles.expression}>{justEvaluated ? history[0]?.expr ?? '' : ''}</div>
        <div className={styles.value}>{display}</div>
      </div>

      {scientific && (
        <div className={styles.sciRow}>
          {['sin(', 'cos(', 'tan(', 'sqrt(', 'log(', 'ln(', '(', ')', 'π', '^'].map((fn) => (
            <button
              key={fn}
              type="button"
              className={styles.keySci}
              onClick={() => appendToken(fn)}
            >
              {fn.replace('(', '')}
            </button>
          ))}
        </div>
      )}

      <div className={styles.keypad}>
        <button type="button" className={`${styles.key} ${styles.keyUtil}`} onClick={handleClear}>
          AC
        </button>
        <button type="button" className={`${styles.key} ${styles.keyUtil}`} onClick={handleNegate}>
          ±
        </button>
        <button type="button" className={`${styles.key} ${styles.keyUtil}`} onClick={handlePercent}>
          %
        </button>
        <button type="button" className={`${styles.key} ${styles.keyOp}`} onClick={() => appendToken('÷')}>
          ÷
        </button>

        {['7', '8', '9'].map((n) => (
          <button key={n} type="button" className={styles.key} onClick={() => appendToken(n)}>
            {n}
          </button>
        ))}
        <button type="button" className={`${styles.key} ${styles.keyOp}`} onClick={() => appendToken('×')}>
          ×
        </button>

        {['4', '5', '6'].map((n) => (
          <button key={n} type="button" className={styles.key} onClick={() => appendToken(n)}>
            {n}
          </button>
        ))}
        <button type="button" className={`${styles.key} ${styles.keyOp}`} onClick={() => appendToken('-')}>
          −
        </button>

        {['1', '2', '3'].map((n) => (
          <button key={n} type="button" className={styles.key} onClick={() => appendToken(n)}>
            {n}
          </button>
        ))}
        <button type="button" className={`${styles.key} ${styles.keyOp}`} onClick={() => appendToken('+')}>
          +
        </button>

        <button type="button" className={styles.key} onClick={() => appendToken('0')}>
          0
        </button>
        <button type="button" className={styles.key} onClick={() => appendToken('.')}>
          .
        </button>
        <button
          type="button"
          className={styles.key}
          aria-label="Backspace"
          onClick={handleBackspace}
        >
          <Delete size={16} />
        </button>
        <button type="button" className={`${styles.key} ${styles.keyEquals}`} onClick={handleEvaluate}>
          =
        </button>
      </div>

      {historyOpen && (
        <div className={styles.historyDrawer}>
          <div className={styles.histHeader}>
            <span>History</span>
            <button
              type="button"
              title="Clear History"
              onClick={() => setHistory([])}
              style={{ color: 'var(--text-muted)' }}
            >
              <Trash2 size={14} />
            </button>
          </div>
          <div className={styles.histList}>
            {history.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 12, padding: 12, textAlign: 'center' }}>
                No calculations yet.
              </div>
            ) : (
              history.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={styles.histItem}
                  onClick={() => {
                    setExpression(item.res);
                    setDisplay(item.res);
                    setJustEvaluated(false);
                    setHistoryOpen(false);
                  }}
                >
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.expr} =</span>
                  <span style={{ fontSize: 15, fontWeight: 600 }}>{item.res}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
