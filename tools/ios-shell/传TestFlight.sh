#!/bin/bash
# 打自用版的包并传到 App Store Connect(内部测试组自动收到)。传之前先问过 Lisa。
# 用法: ./传TestFlight.sh   每次自动把 CFBundleVersion 加 1
set -euo pipefail
cd "$(dirname "$0")/LisaPhone"
P=LisaPhone/Info.plist; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
V=$(( $(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' $P) + 1 ))
sed -i '' "s#<key>CFBundleVersion</key><string>[0-9]*</string>#<key>CFBundleVersion</key><string>$V</string>#" $P
xcodebuild -project LisaPhone.xcodeproj -scheme LisaPhone -configuration Release -destination 'generic/platform=iOS' -archivePath "$T/a.xcarchive" -derivedDataPath "$T/dd" -allowProvisioningUpdates archive | tail -3
cat > "$T/o.plist" <<X
<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>method</key><string>app-store-connect</string><key>destination</key><string>upload</string><key>teamID</key><string>833PWT4YBQ</string><key>signingStyle</key><string>automatic</string></dict></plist>
X
xcodebuild -exportArchive -archivePath "$T/a.xcarchive" -exportOptionsPlist "$T/o.plist" -exportPath "$T/o" -allowProvisioningUpdates | tail -5
echo "传上去的是 build $V"
