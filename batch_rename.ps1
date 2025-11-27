# Batch Rename Script
# Function: Find files in the specified directory whose names contain "-" and add a specified string after "-"

param(
    # Specify the directory path to process, defaults to current directory
    [Parameter(Mandatory=$false)]
    [string]$Path = ".",
    
    # Specify the string to add after "-"
    [Parameter(Mandatory=$true)]
    [string]$AppendString,
    
    # Preview mode - only show changes without actually executing (WhatIf mode)
    [Parameter(Mandatory=$false)]
    [switch]$WhatIf = $false
)

# Check if directory exists
if (-not (Test-Path $Path)) {
    Write-Error "The specified path '$Path' does not exist."
    exit 1
}

# Get all files in the directory (excluding subdirectories)
$files = Get-ChildItem -Path $Path -File

# Check if there are files
if ($files.Count -eq 0) {
    Write-Host "No files found in the specified directory."
    exit 0
}

Write-Host "Processing directory: $Path"
Write-Host "Will add string '$AppendString' after '-' in filenames"
if ($WhatIf) {
    Write-Host "[Preview Mode] Will only show changes without actually renaming files"
}
Write-Host ""

$renamedCount = 0

foreach ($file in $files) {
    $fileName = $file.Name
    $fileExtension = $file.Extension
    
    # Check if filename contains "-"
    if ($fileName -like "*-*") {
        # Separate filename and extension
        $baseName = [System.IO.Path]::GetFileNameWithoutExtension($fileName)
        $newBaseName = ""
        
        # Find the position of the last "-" and insert string after it
        $lastDashIndex = $baseName.LastIndexOf("-")
        if ($lastDashIndex -ge 0) {
            # Insert specified string after the last "-"
            $newBaseName = $baseName.Insert($lastDashIndex + 1, $AppendString)
        } else {
            # If "-" is not found, keep original filename
            $newBaseName = $baseName
        }
        
        # Construct new filename
        $newFileName = $newBaseName + $fileExtension
        
        # Only rename if filename actually changes
        if ($newFileName -ne $fileName) {
            $oldFullPath = $file.FullName
            $newFullPath = Join-Path $file.DirectoryName $newFileName
            
            if ($WhatIf) {
                Write-Host "[Preview] Will rename: '$fileName' -> '$newFileName'"
            } else {
                try {
                    Rename-Item -Path $oldFullPath -NewName $newFileName -ErrorAction Stop
                    Write-Host "Renamed: '$fileName' -> '$newFileName'"
                    $renamedCount++
                } catch {
                    Write-Warning "Rename failed: '$fileName' -> '$newFileName'. Error: $_"
                }
            }
        }
    }
}

if ($WhatIf) {
    Write-Host ""
    Write-Host "Preview completed. Use the same command without -WhatIf parameter to actually perform the rename operation."
} else {
    Write-Host ""
    Write-Host "Processing completed. Renamed $renamedCount files."
}