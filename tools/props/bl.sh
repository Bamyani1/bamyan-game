#!/bin/zsh
# bl.sh script.py args... : headless Blender, no user prefs, no autoexec, quiet
s=$1; shift
exec /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --disable-autoexec -P "$s" -- "$@" 2>&1 | grep -vE "^( ArchWarn| Function: Arch|     File: /Users/jonas|     Line: |Blender |Fra:|Saved: |Time: |Info: |$)|INFO|glTF import finished|Read blend"
