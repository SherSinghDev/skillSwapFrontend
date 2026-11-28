const path = require('path');
const iconMap = require('./lucide-icon-map.json');

module.exports = function ({ types: t }) {
  return {
    visitor: {
      ImportDeclaration(importPath) {
        if (importPath.node.source.value === 'lucide-react-native') {
          const specifiers = importPath.node.specifiers;
          const newImports = [];
          const remainingSpecifiers = [];

          for (const spec of specifiers) {
            if (spec.type === 'ImportSpecifier') {
              const importedName = spec.imported.name;
              const localName = spec.local.name;
              const targetFile = iconMap[importedName];

              if (targetFile) {
                newImports.push(
                  t.importDeclaration(
                    [t.importDefaultSpecifier(t.identifier(localName))],
                    t.stringLiteral(`lucide-react-native/dist/esm/icons/${targetFile}`)
                  )
                );
              } else {
                remainingSpecifiers.push(spec);
              }
            } else {
              remainingSpecifiers.push(spec);
            }
          }

          if (newImports.length > 0) {
            if (remainingSpecifiers.length > 0) {
              importPath.node.specifiers = remainingSpecifiers;
              importPath.insertAfter(newImports);
            } else {
              importPath.replaceWithMultiple(newImports);
            }
          }
        }
      }
    }
  };
};
