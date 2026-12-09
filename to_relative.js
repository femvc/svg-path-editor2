hui = window.hui || {}
hui.importCssString = hui.importCssString || function importCssString(cssText, id) {
  var style = document.createElement('style')
  if (id) {
    var old = document.getElementById(id)
    if (old) old.parentNode.removeChild(old)

    style.id = id
  }

  var head = document.head || document.body || document.documentElement
  head.insertBefore(style, head.lastChild)
  if (head !== document.documentElement && style.nextSibling) {
    head.insertBefore(style.nextSibling, style)
  }
  style.setAttribute('type', 'text/css')
  // all browsers, except IE before version 9
  if (style.styleSheet) style.styleSheet.cssText = cssText
  // Internet Explorer before version 9
  else style.appendChild(document.createTextNode(cssText))

  return style
}


// Adapters between the editor's { type: 'C', params: [...] } commands and svg-pathdata commands
var PATHDATA_FIELDS = {
  M: ['x', 'y'], L: ['x', 'y'], T: ['x', 'y'], H: ['x'], V: ['y'],
  C: ['x1', 'y1', 'x2', 'y2', 'x', 'y'],
  S: ['x2', 'y2', 'x', 'y'],
  Q: ['x1', 'y1', 'x', 'y'],
  A: ['rX', 'rY', 'xRot', 'lArcFlag', 'sweepFlag', 'x', 'y']
};
var PATHDATA_LETTERS = {};
['CLOSE_PATH:Z', 'MOVE_TO:M', 'HORIZ_LINE_TO:H', 'VERT_LINE_TO:V', 'LINE_TO:L', 'CURVE_TO:C',
  'SMOOTH_CURVE_TO:S', 'QUAD_TO:Q', 'SMOOTH_QUAD_TO:T', 'ARC:A'].forEach(function (pair) {
  var p = pair.split(':');
  PATHDATA_LETTERS[svgpathdata.SVGPathData[p[0]]] = p[1];
});

function fromPathDataCommand(c) {
  var letter = PATHDATA_LETTERS[c.type];
  if (letter === 'Z') return { type: 'Z', params: [] };
  return {
    type: c.relative ? letter.toLowerCase() : letter,
    params: PATHDATA_FIELDS[letter].map(function (k) { return c[k]; })
  };
}

function toPathDataCommand(cmd) {
  var letter = cmd.type.toUpperCase();
  var typeCode = Object.keys(PATHDATA_LETTERS).filter(function (k) { return PATHDATA_LETTERS[k] === letter; })[0];
  var c = { type: Number(typeCode) };
  if (letter === 'Z') return c;
  c.relative = cmd.type !== letter;
  PATHDATA_FIELDS[letter].forEach(function (k, i) { c[k] = cmd.params[i]; });
  return c;
}

/**
 * Parse a path string leniently: commands parsed before a syntax error are kept
 */
function parsePathData(pathString) {
  var parser = new svgpathdata.SVGPathDataParser();
  var out = [];
  try {
    parser.parse(pathString, out);
    parser.finish(out);
  } catch (e) { /* keep what was parsed so far */ }
  return out.map(fromPathDataCommand);
}

/**
 * Toggle one command between absolute and relative form
 * @returns the converted command (or the commands array when aIndex is not a number)
 */
function autoTransformCommand(commands, aIndex) {
  if (typeof aIndex !== 'number') return commands;

  var cmd = commands[aIndex];
  var data = new svgpathdata.SVGPathData(commands.map(toPathDataCommand));
  data = cmd.type === cmd.type.toUpperCase() ? data.toRel() : data.toAbs();
  return fromPathDataCommand(data.round(1e6).commands[aIndex]);
}
