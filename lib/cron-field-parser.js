
/**
 * Parses a minute field from a crontab line.
 *
 * @param {String} string - the field, e.g. a stepped wildcard or a list "0,15,30-45"
 * @returns {Object} the parsed AST as produced by 'parse'
 * @throws {Error} when the field is not valid for minutes
 */
export function parseMinute(string) {
  return parse(lex(string), 0, 59);
}

/**
 * Parses an hour field from a crontab line.
 *
 * @param {String} string - the field, e.g. "*" or "9-17/2"
 * @returns {Object} the parsed AST as produced by 'parse'
 * @throws {Error} when the field is not valid for hours
 */
export function parseHour(string) {
  return parse(lex(string), 0, 23);
}

/**
 * Parses a day-of-month field from a crontab line.
 *
 * @param {String} string - the field, e.g. "1" or "1-15,20"
 * @returns {Object} the parsed AST as produced by 'parse'
 * @throws {Error} when the field is not valid for days of the month
 */
export function parseDay(string) {
  return parse(lex(string), 1, 31);
}

/**
 * Parses a month field from a crontab line.
 *
 * @param {String} string - the field, e.g. a stepped wildcard or "1,7,12"
 * @returns {Object} the parsed AST as produced by 'parse'
 * @throws {Error} when the field is not valid for months
 */
export function parseMonth(string) {
  return parse(lex(string), 1, 12);
}

/**
 * Parses a day-of-week field from a crontab line. Unlike traditional cron,
 * both 0 and 7 denote Sunday (and duplicate values are accepted as-is).
 *
 * @param {String} string - the field, e.g. "1" or "1-5"
 * @returns {Object} the parsed AST as produced by 'parse'
 * @throws {Error} when the field is not valid for days of the week
 */
export function parseWeekday(string) {
  return parse(lex(string), 0, 7);
}

/**
 * Splits a field into tokens: numbers and the symbols '*', '/', '-', ','.
 * Any other non-whitespace character becomes an 'error' token, which the
 * parser rejects at its next step.
 *
 * @param {String} string - the field to tokenize
 * @returns {Array<{kind: String, symbol: String, range: Number[]}>} tokens with kind, text and source offsets
 */
function lex(string) {
  const kinds = { '*': 'star', '/': 'slash', '-': 'dash', ',': 'comma' };
  const tokens = [];

  for (const match of string.matchAll(/\d+|\S/g)) {
    const symbol = match[0];
    const begin = match.index;

    tokens.push({
      kind: /^\d+/.test(symbol) ? 'number' : kinds[symbol] ?? 'error',
      symbol,
      range: [begin, begin + symbol.length - 1]
    });
  }

  return tokens;
}

/**
 * Grammar
 *
 * Start    -> Wildcard | List
 * Wildcard -> '*' Step?
 * List     -> Range (',' Range)*
 * Range    -> Number ('-' Number)? Step?
 * Step     -> '/' Number
 * Number   -> [0-9]+
 *
 * The returned AST is one of the following:
 *
 *   { kind: "wildcard", step? }
 *   { kind: "number", value, step? }
 *   { kind: "range", rangeBegin, rangeEnd?, step? }
 *   { kind: "list", values } where values is an array consisting of number, range or both.
 *
 * @param {Array} tokens - an array of tokens such as from the 'lex' function above.
 * @param {Number} minNumber - the lower bound a number must satisfy.
 * @param {Number} maxNumber - the upper bound a number must satisfy.
 * @returns {Object} the parsed AST (see above)
 * @throws {Error} when the tokens do not match the grammar
 */
function parse(tokens, minNumber, maxNumber) {
  let ast = null; // The AST built so far, or null when no element is being built yet.
  let state = 'start';
  let values = null; // The committed elements of a list, null while the field is a single element.
  let pending = null; // A number seen but not yet committed to an element.
  let lastToken = null;

  const numberElement = (value) => ({ kind: "number", value });

  const commitValue = (value) => {
    if (values === null) {
      values = [value];
    } else {
      values.push(value);
    }
  };

  for (const token of tokens) {
    lastToken = token;
    const { kind, symbol, range } = token;

    switch (state) {
    case 'start': // Rule: Start -> Wildcard | List
      switch (kind) {
      case 'star':
        state = 'wildcard'; // Next: Wildcard -> '*' Step?
        ast = { kind: "wildcard" };
        continue;

      case 'number':
        state = 'number'; // Next: Range -> Number ('-' Number)? Step?
        pending = boundsCheck(parseInt(symbol), minNumber, maxNumber, range);
        continue;

      default:
        bail(`expected either a wildcard or a number, got '${symbol}'`, range);
      }

    case 'wildcard': // Rule: Wildcard -> '*' Step?
      switch (kind) {
      case 'slash':
        state = 'step'; // Next: Step -> '/' Number
        continue;
      default:
        bail(`expected a step (i.e., '/<number>'), got '${symbol}'.`, range);
      }

    case 'number': // Rule: List -> Range (',' Range)*
      switch (kind) {
      case 'dash':
        state = 'range'; // Next: Range -> Number ('-' Number)?
        ast = { kind: "range", rangeBegin: pending };
        pending = null;
        continue;

      case 'slash':
        state = 'step'; // Next: Step -> '/' Number
        ast = numberElement(pending);
        continue;

      case 'comma':
        state = 'after-comma'; // Next: List -> Range (',' Range)*
        commitValue(numberElement(pending));
        pending = null;
        continue;

      default:
        bail(`expected '-', '/' or no more input after a number, got '${symbol}'`, range);
      }

    case 'range': // Rule: Range -> Number ('-' Number)?
      switch (kind) {
      case 'number': {
        const end = boundsCheck(parseInt(symbol), minNumber, maxNumber, range);
        if (end < ast.rangeBegin) {
          bail(`a range ends at '${end}' before it begins at '${ast.rangeBegin}'`, range);
        }
        ast.rangeEnd = end;
        state = 'range-done';
        continue;
      }

      default:
        bail(`a range includes a number after '-' (i.e., '<begin>-<end>'), got '${symbol}'.`, range);
      }

    case 'range-done': // Rule: Range -> Number ('-' Number)? Step?
      switch (kind) {
      case 'slash':
        state = 'step'; // Next: Step -> '/' Number
        continue;

      case 'comma':
        state = 'after-comma'; // Next: List -> Range (',' Range)*
        commitValue(ast);
        continue;

      default:
        bail(`expected ',' or '/' after a range, got '${symbol}'`, range);
      }

    case 'step': // Rule: Step -> '/' Number
      switch (kind) {
      case 'number':
        state = 'after-step';
        ast.step = boundsCheck(parseInt(symbol), 1, maxNumber, range);
        continue;
      default:
        bail(`a step includes a number after '/' (i.e., '/<number>'), got '${symbol}'.`, range);
      }

    case 'after-step': // Rule: List -> Range (',' Range)*
      switch (kind) {
      case 'comma':
        if (ast.kind === 'wildcard') {
          bail(`a list cannot contain a wildcard ',', got '${symbol}'`, range);
        }
        state = 'after-comma'; // Next: List -> Range (',' Range)*
        commitValue(ast);
        continue;

      default:
        bail(`expected ',' or no more input after a step, got '${symbol}'`, range);
      }

    case 'after-comma': // Rule: List -> Range (',' Range)*
      switch (kind) {
      case 'number':
        state = 'number'; // Next: Range -> Number ('-' Number)? Step?
        pending = boundsCheck(parseInt(symbol), minNumber, maxNumber, range);
        continue;

      default:
        bail(`expected a number after ',', got '${symbol}'`, range);
      }

    default:
      bail(`Invalid field syntax: '${symbol}'`, range);
    }
  }

  switch (state) {
  case 'start':
    bail(`expected either a wildcard or a number, but the field is empty`, [0, 0]);

  case 'number': // A bare number, or the last element of a list.
    if (values === null) {
      ast = numberElement(pending);
    } else {
      commitValue(numberElement(pending));
    }
    break;

  case 'range-done':
  case 'after-step': // A single element, or the last element of a list.
    if (values !== null) {
      commitValue(ast);
    }
    break;

  case 'wildcard': // Rule: Start -> Wildcard
    break;

  default: // 'range', 'step', 'after-comma' cannot end the field.
    bail(`expected more input, but the field ended`, lastToken === null ? [0, 0] : lastToken.range);
  }

  if (values !== null) {
    ast = { kind: "list", values };
  }

  return ast;
}

/**
 * Returns the value when it lies within [minNumber, maxNumber]; bails otherwise.
 *
 * @param {Number} value - the parsed number
 * @param {Number} minNumber - the lowest allowed value
 * @param {Number} maxNumber - the highest allowed value
 * @param {Number[]} range - the token source offsets, used in the error message
 * @returns {Number} the value, unchanged
 * @throws {Error} when the value lies outside the bounds
 */
function boundsCheck(value, minNumber, maxNumber, range) {
  if (minNumber <= value && value <= maxNumber) {
    return value;
  } else {
    bail(`Encountered a number '${value}' outside the range [${minNumber},${maxNumber}]`, range);
  }
}

/**
 * Throws a syntax error that mentions the source offsets the parser was reading.
 *
 * @param {String} message - description of what went wrong
 * @param {Number[]} range - the offending token [begin, end] offsets
 * @returns {never} never returns; always throws
 * @throws {Error} always
 */
function bail(message, range) {
  const location = range[0] === range[1]
        ? `at offset ${ range[0]}`
        : `between the offset range [${range}]`;

  throw new Error(`${message}\n    ${location}`);
}

export default {
  parseMinute,
  parseHour,
  parseDay,
  parseMonth,
  parseWeekday,
}
