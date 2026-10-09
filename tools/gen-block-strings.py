# -*- coding: utf-8 -*-
# Collects the __("…") strings of the four block editor scripts and writes
# includes/block-strings.php (German source string => translated text), so the
# block editor is translated through the same .mo file as the PHP side.
#   python gen-block-strings.py <plugin dir>
import io, re, sys, glob, os, json

plugin = sys.argv[1]
strings = []
for path in sorted(glob.glob(os.path.join(plugin, 'blocks', '*', 'index.js'))):
    src = io.open(path, encoding='utf-8').read()
    for m in re.finditer(r'__\(\s*("(?:[^"\\]|\\.)*")\s*,?\s*\)', src):
        text = json.loads(m.group(1))
        if text not in strings:
            strings.append(text)


def php(s):
    return "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"


out = ["<?php", "/**", " * Strings of the block editor scripts (index.js of each block).", " *",
       " * Generated from the __( \"…\" ) calls in those scripts; the scripts look a",
       " * string up by its German source text. Keeping them here lets one .mo file",
       " * translate PHP and JavaScript.", " *", " * @package platzeo_Reservations", " */", "",
       "if ( ! defined( 'ABSPATH' ) ) {", "\texit;", "}", "", "return array("]
for s in strings:
    out.append("\t%s => __( %s, 'platzeo-reservations' )," % (php(s), php(s)))
out.append(");")
io.open(os.path.join(plugin, 'includes', 'block-strings.php'), 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')
print(len(strings), 'strings')
