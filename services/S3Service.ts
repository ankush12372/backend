import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

class S3Service {
    private s3: S3Client;
    private bucketName: string;

    constructor() {
        this.s3 = new S3Client({
            region: process.env.AWS_REGION,
        });
        this.bucketName = process.env.AWS_S3_BUCKET || "";
    }

    async uploadImage(file: Express.Multer.File, folder = "uploads"): Promise<string> {
        if (!file) throw new Error("No file provided");

        const timestamp = Date.now();
        const sanitizedFileName = file.originalname.replace(/\s+/g, "_");
        const key = `${folder}/${timestamp}-${sanitizedFileName}`;

        const command = new PutObjectCommand({
            Bucket: this.bucketName,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype,
        });

        await this.s3.send(command);

        return `https://${this.bucketName}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
    }
}

export default new S3Service();
