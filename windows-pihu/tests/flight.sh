set -eu
dir=$(mktemp -d)
rt=$(dotnet --list-runtimes|awk '/^Microsoft.NETCore.App 8\./{gsub(/\[|\]/,"",$3);print $3"/"$2;exit}')
refs=()
for dll in "$rt"/*.dll;do refs+=("-r:$dll");done
dotnet "$CSC" -nologo -nostdlib+ "${refs[@]}" -out:"$dir/f.dll" windows-pihu/Motion.cs windows-pihu/tests/Flight.cs
cp "$(dirname "$CSC")/csc.runtimeconfig.json" "$dir/f.runtimeconfig.json"
dotnet "$dir/f.dll"
