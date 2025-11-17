import { S3Client } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";

class S3Service {
    private s3: S3Client;
    private bucketName: string;

    constructor() {
        const region = process.env.AWS_REGION;
        this.bucketName = process.env.AWS_S3_BUCKET || "";

        const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
        const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

        this.s3 = new S3Client({
            region,
            credentials:
                accessKeyId && secretAccessKey
                    ? { accessKeyId, secretAccessKey }
                    : undefined,
        });
    }

    async uploadFile(
        file: Express.Multer.File,
        folder = "uploads"
    ): Promise<string> {
        if (!file) throw new Error("No file provided");

        const timestamp = Date.now();
        const sanitizedName = file.originalname.replace(/\s+/g, "_");
        const key = `${folder}/${timestamp}-${sanitizedName}`;

        const upload = new Upload({
            client: this.s3,
            params: {
                Bucket: this.bucketName,
                Key: key,
                Body: file.buffer,
                ContentType: file.mimetype,
            },
            partSize: 5 * 1024 * 1024, 
            queueSize: 5, 
        });

        upload.on("httpUploadProgress", (progress) => {
            if (progress.loaded && progress.total) {
                console.log(
                    `Upload Progress: ${Math.round(
                        (progress.loaded / progress.total) * 100
                    )}%`
                );
            }
        });

        await upload.done();

        return `https://${this.bucketName}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
    }
}

export default new S3Service();
