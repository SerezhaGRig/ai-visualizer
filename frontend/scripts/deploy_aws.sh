#!/bin/bash
set -e

BUCKET_NAME="${AWS_S3_BUCKET:?Please set AWS_S3_BUCKET environment variable before deploying.}"
REGION="${AWS_REGION:-us-east-1}"

echo "Starting deployment to S3 bucket: $BUCKET_NAME"

# 1. Check if bucket exists, create if not
set +e
aws s3 ls "s3://$BUCKET_NAME" > /dev/null 2>&1
LS_EXIT_CODE=$?
set -e

if [ $LS_EXIT_CODE -ne 0 ]; then
    echo "Bucket does not exist. Creating..."
    aws s3 mb "s3://$BUCKET_NAME" --region "$REGION"
else
    echo "Bucket already exists."
fi

# 2. Disable Block Public Access so we can apply a public read policy
echo "Configuring Public Access Block..."
aws s3api put-public-access-block --bucket "$BUCKET_NAME" --public-access-block-configuration "BlockPublicAcls=false,IgnorePublicAcls=false,BlockPublicPolicy=false,RestrictPublicBuckets=false"

# 3. Apply Public Read Bucket Policy
echo "Applying Bucket Policy for public read access..."
POLICY=$(cat <<EOF
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "PublicReadGetObject",
            "Effect": "Allow",
            "Principal": "*",
            "Action": "s3:GetObject",
            "Resource": "arn:aws:s3:::$BUCKET_NAME/*"
        }
    ]
}
EOF
)

POLICY_FILE=$(mktemp)
echo "$POLICY" > "$POLICY_FILE"
aws s3api put-bucket-policy --bucket "$BUCKET_NAME" --policy "file://$POLICY_FILE"
rm "$POLICY_FILE"

# 4. Configure Static Website Hosting
echo "Configuring static website hosting..."
aws s3 website "s3://$BUCKET_NAME/" --index-document index.html --error-document index.html

# 5. Build the React project
echo "Building Frontend..."
cd ..
npm run build

# 6. Sync files to S3
echo "Syncing files to S3..."
aws s3 sync dist/ "s3://$BUCKET_NAME/" --delete

WEBSITE_URL="http://$BUCKET_NAME.s3-website-$REGION.amazonaws.com"

# 7. Setup CloudFront (HTTPS)
ORIGIN_DOMAIN="$BUCKET_NAME.s3-website-$REGION.amazonaws.com"
echo "Configuring CloudFront (HTTPS)..."

DIST_ID=$(aws cloudfront list-distributions --query "DistributionList.Items[?Origins.Items[?DomainName=='$ORIGIN_DOMAIN']].Id" --output text)

if [ -z "$DIST_ID" ] || [ "$DIST_ID" == "None" ]; then
    echo "Creating new CloudFront distribution..."
    CREATE_OUTPUT=$(aws cloudfront create-distribution --origin-domain-name "$ORIGIN_DOMAIN" --query "Distribution.[Id,DomainName]" --output text)
    DIST_ID=$(echo "$CREATE_OUTPUT" | awk '{print $1}')
    CF_DOMAIN=$(echo "$CREATE_OUTPUT" | awk '{print $2}')
else
    DIST_ID=$(echo "$DIST_ID" | awk '{print $1}')
    echo "Found existing CloudFront distribution: $DIST_ID"
    CF_DOMAIN=$(aws cloudfront get-distribution --id "$DIST_ID" --query "Distribution.DomainName" --output text)
fi

echo "Invalidating CloudFront cache..."
aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/*" > /dev/null

HTTPS_WEBSITE_URL="https://$CF_DOMAIN"

echo ""
echo "================================================="
echo -e "\033[0;32mDeployment Successful!\033[0m"
echo -e "\033[0;36mFrontend S3 Origin: $WEBSITE_URL\033[0m"
echo -e "\033[0;36mFrontend CloudFront (HTTPS): $HTTPS_WEBSITE_URL\033[0m"
echo "================================================="
