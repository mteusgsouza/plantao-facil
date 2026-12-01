// Regra local: todo componente exportado deve aceitar className (ou rest props).
const MSG = 'Componente exportado deve aceitar className (CLAUDE.md › Todo componente é estilizável)';
const PASCAL = /^[A-Z][A-Za-z0-9]*$/;

function containsJsx(node) {
  let found = false;
  const visit = (n) => {
    if (found || !n || typeof n.type !== 'string') return;
    if (n.type === 'JSXElement' || n.type === 'JSXFragment') {
      found = true;
      return;
    }
    for (const key of Object.keys(n)) {
      if (key === 'parent') continue;
      const v = n[key];
      if (Array.isArray(v)) v.forEach(visit);
      else if (v && typeof v.type === 'string') visit(v);
    }
  };
  visit(node.body);
  return found;
}

function acceptsClassName(fn) {
  const param = fn.params[0];
  if (!param) return false;
  if (param.type === 'Identifier') return true; // props: Props — não dá para checar sem tipos
  if (param.type === 'AssignmentPattern') return acceptsClassName({ params: [param.left] });
  if (param.type !== 'ObjectPattern') return true;
  return param.properties.some(
    (p) =>
      p.type === 'RestElement' ||
      (p.type === 'Property' && p.key && (p.key.name === 'className' || p.key.value === 'className')),
  );
}

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: 'problem',
    schema: [{ type: 'object', properties: { ignoreSuffix: { type: 'string' } }, additionalProperties: false }],
    messages: { missing: MSG },
  },
  create(context) {
    const ignoreSuffix = context.options[0]?.ignoreSuffix;
    const fns = new Map(); // nome -> nó função
    const exported = new Set();

    const register = (name, fn) => {
      if (
        name &&
        PASCAL.test(name) &&
        (fn.type === 'FunctionDeclaration' || fn.type === 'FunctionExpression' || fn.type === 'ArrowFunctionExpression')
      )
        fns.set(name, fn);
    };
    const unwrap = (init) => {
      // memo(forwardRef(() => ...)) etc.
      let n = init;
      while (n && n.type === 'CallExpression' && n.arguments[0]) n = n.arguments[0];
      return n;
    };

    return {
      FunctionDeclaration(node) {
        if (node.id) register(node.id.name, node);
      },
      VariableDeclarator(node) {
        if (node.id.type === 'Identifier' && node.init) register(node.id.name, unwrap(node.init));
      },
      ExportNamedDeclaration(node) {
        const d = node.declaration;
        if (d?.type === 'FunctionDeclaration' && d.id) exported.add(d.id.name);
        if (d?.type === 'VariableDeclaration')
          d.declarations.forEach((x) => x.id.type === 'Identifier' && exported.add(x.id.name));
        if (!d) node.specifiers.forEach((s) => exported.add(s.local.name));
      },
      ExportDefaultDeclaration(node) {
        const d = node.declaration;
        if (d.type === 'Identifier') exported.add(d.name);
        else if (d.type === 'FunctionDeclaration' && d.id) exported.add(d.id.name);
      },
      'Program:exit'() {
        for (const name of exported) {
          const fn = fns.get(name);
          if (!fn || !containsJsx(fn)) continue;
          if (ignoreSuffix && name.endsWith(ignoreSuffix)) continue;
          if (!acceptsClassName(fn)) context.report({ node: fn.id ?? fn, messageId: 'missing' });
        }
      },
    };
  },
};
export default rule;
