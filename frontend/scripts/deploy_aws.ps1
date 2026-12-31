$ErrorActionPreference = "Stop"

$BucketName = if ($env:AWS_S3_BUCKET) { $env:AWS_S3_BUCKET } else { throw "Please set AWS_S3_BUCKET environment variable before deploying." }
$Region = if ($env:AWS_REGION) { $env:AWS_REGION } else { "us-east-1" }

Write-Host "Starting deployment to S3 bucket: $BucketName"

# 1. Check if bucket exists, create if not
$ErrorActionPreference = "Continue"
$bucketExists = aws s3 ls "s3://$BucketName" 2>$null
$lsExitCode = $LASTEXITCODE
$ErrorActionPreference = "Stop"

if ($lsExitCode -ne 0) {
    Write-Host "Bucket does not exist. Creating..."
    aws s3 mb "s3://$BucketName" --region $Region
} else {
    Write-Host "Bucket already exists."
}

# 2. Disable Block Public Access so we can apply a public read policy
Write-Host "Configuring Public Access Block..."
aws s3api put-public-access-block --bucket $BucketName --public-access-block-configuration "BlockPublicAcls=false,IgnorePublicAcls=false,BlockPublicPolicy=false,RestrictPublicBuckets=false"

# 3. Apply Public Read Bucket Policy
Write-Host "Applying Bucket Policy for public read access..."
$Policy = @"
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "PublicReadGetObject",
            "Effect": "Allow",
            "Principal": "*",
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::$BucketName/*"
        }
    ]
}
"@
$PolicyPath = [System.IO.Path]::GetTempFileName()
Set-Content -Path $PolicyPath -Value $Policy
aws s3api put-bucket-policy --bucket $BucketName --policy file://$PolicyPath
Remove-Item $PolicyPath

# 4. Configure Static Website Hosting
Write-Host "Configuring static website hosting..."
aws s3 website "s3://$BucketName/" --index-document index.html --error-document index.html

# 5. Build the React project
Write-Host "Building Frontend..."
cd ..
cmd.exe /c "npm run build"
if ($LASTEXITCODE -ne 0) {
    Write-Host "Build failed!" -ForegroundColor Red
    exit $LASTEXITCODE
}

# 6. Sync files to S3
Write-Host "Syncing files to S3..."
aws s3 sync dist/ "s3://$BucketName/" --delete

$WebsiteUrl = "http://$BucketName.s3-website-$Region.amazonaws.com"

# 7. Setup CloudFront (HTTPS)
$OriginDomain = "$BucketName.s3-website-$Region.amazonaws.com"
Write-Host "Configuring CloudFront (HTTPS)..."

$DistId = aws cloudfront list-distributions --query "DistributionList.Items[?Origins.Items[?DomainName=='$OriginDomain']].Id" --output text
if ($DistId -and $DistId -ne "None") {
    $DistId = ($DistId -split '\s+')[0]
    Write-Host "Found existing CloudFront distribution: $DistId"
    $CFDomain = aws cloudfront get-distribution --id $DistId --query "Distribution.DomainName" --output text
} else {
    Write-Host "Creating new CloudFront distribution..."
    $CreateOutput = aws cloudfront create-distribution --origin-domain-name $OriginDomain --query "Distribution.[Id,DomainName]" --output text
    $Parts = $CreateOutput -split '\s+'
    $DistId = $Parts[0]
    $CFDomain = $Parts[1]
}

Write-Host "Invalidating CloudFront cache..."
aws cloudfront create-invalidation --distribution-id $DistId --paths "/*" | Out-Null

$HttpsWebsiteUrl = "https://$CFDomain"

Write-Host ""
Write-Host "=================================================" -ForegroundColor Green
Write-Host "Deployment Successful!" -ForegroundColor Green
Write-Host "Frontend S3 Origin: $WebsiteUrl" -ForegroundColor Cyan
Write-Host "Frontend CloudFront (HTTPS): $HttpsWebsiteUrl" -ForegroundColor Cyan
Write-Host "=================================================" -ForegroundColor Green
