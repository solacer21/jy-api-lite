#!/usr/bin/env pwsh
param([Parameter(Mandatory=$false)][string[]]$Args)
node (Join-Path $PSScriptRoot 'create-api-doc.mjs') @Args
