"""
S3 Storage Service for handling file uploads and downloads with AWS S3
"""
import os
import logging
import boto3
from botocore.exceptions import ClientError, NoCredentialsError
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from datetime import datetime, timedelta
from typing import Optional, Tuple, Dict, Any

logger = logging.getLogger(__name__)


class S3Service:
    """Service for handling S3 operations for file storage"""
    
    def __init__(self):
        self.use_s3 = getattr(settings, 'USE_S3', False)
        self.bucket_name = getattr(settings, 'AWS_STORAGE_BUCKET_NAME', None)
        
        if self.use_s3:
            try:
                self.s3_client = boto3.client(
                    's3',
                    aws_access_key_id=getattr(settings, 'AWS_ACCESS_KEY_ID', None),
                    aws_secret_access_key=getattr(settings, 'AWS_SECRET_ACCESS_KEY', None),
                    region_name=getattr(settings, 'AWS_S3_REGION_NAME', 'us-east-1')
                )
                logger.info("S3 client initialized successfully")
            except Exception as e:
                logger.error(f"Failed to initialize S3 client: {e}")
                self.use_s3 = False
                self.s3_client = None
        else:
            self.s3_client = None
    
    def is_s3_enabled(self) -> bool:
        """Check if S3 is properly configured and enabled"""
        return self.use_s3 and self.s3_client is not None and self.bucket_name is not None
    
    def store_file(self, file_content: bytes, file_path: str, content_type: str = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') -> Tuple[bool, str, Optional[str]]:
        """
        Store file either in S3 or local filesystem
        
        Args:
            file_content: File content as bytes
            file_path: Relative path where to store the file
            content_type: MIME type of the file
            
        Returns:
            Tuple of (success, stored_path, error_message)
        """
        try:
            if self.is_s3_enabled():
                return self._store_to_s3(file_content, file_path, content_type)
            else:
                return self._store_locally(file_content, file_path)
        except Exception as e:
            logger.error(f"Error storing file {file_path}: {e}")
            return False, "", str(e)
    
    def _store_to_s3(self, file_content: bytes, file_path: str, content_type: str) -> Tuple[bool, str, Optional[str]]:
        """Store file to S3 bucket"""
        try:
            self.s3_client.put_object(
                Bucket=self.bucket_name,
                Key=file_path,
                Body=file_content,
                ContentType=content_type,
                Metadata={
                    'uploaded_at': datetime.now().isoformat(),
                    'original_name': os.path.basename(file_path)
                }
            )
            logger.info(f"File stored to S3: s3://{self.bucket_name}/{file_path}")
            return True, file_path, None
        except ClientError as e:
            error_msg = f"AWS S3 error: {e}"
            logger.error(error_msg)
            return False, "", error_msg
        except Exception as e:
            error_msg = f"Unexpected error storing to S3: {e}"
            logger.error(error_msg)
            return False, "", error_msg
    
    def _store_locally(self, file_content: bytes, file_path: str) -> Tuple[bool, str, Optional[str]]:
        """Store file to local filesystem using Django's default storage"""
        try:
            content_file = ContentFile(file_content)
            stored_path = default_storage.save(file_path, content_file)
            logger.info(f"File stored locally: {stored_path}")
            return True, stored_path, None
        except Exception as e:
            error_msg = f"Error storing file locally: {e}"
            logger.error(error_msg)
            return False, "", error_msg
    
    def retrieve_file(self, file_path: str) -> Tuple[bool, Optional[bytes], Optional[str]]:
        """
        Retrieve file content from S3 or local filesystem
        
        Args:
            file_path: Path to the file
            
        Returns:
            Tuple of (success, file_content, error_message)
        """
        try:
            if self.is_s3_enabled():
                return self._retrieve_from_s3(file_path)
            else:
                return self._retrieve_locally(file_path)
        except Exception as e:
            logger.error(f"Error retrieving file {file_path}: {e}")
            return False, None, str(e)
    
    def _retrieve_from_s3(self, file_path: str) -> Tuple[bool, Optional[bytes], Optional[str]]:
        """Retrieve file from S3 bucket"""
        try:
            response = self.s3_client.get_object(Bucket=self.bucket_name, Key=file_path)
            file_content = response['Body'].read()
            logger.info(f"File retrieved from S3: s3://{self.bucket_name}/{file_path}")
            return True, file_content, None
        except ClientError as e:
            if e.response['Error']['Code'] == 'NoSuchKey':
                error_msg = f"File not found in S3: {file_path}"
            else:
                error_msg = f"AWS S3 error retrieving file: {e}"
            logger.error(error_msg)
            return False, None, error_msg
        except Exception as e:
            error_msg = f"Unexpected error retrieving from S3: {e}"
            logger.error(error_msg)
            return False, None, error_msg
    
    def _retrieve_locally(self, file_path: str) -> Tuple[bool, Optional[bytes], Optional[str]]:
        """Retrieve file from local filesystem"""
        try:
            if not default_storage.exists(file_path):
                error_msg = f"File not found locally: {file_path}"
                logger.error(error_msg)
                return False, None, error_msg
            
            with default_storage.open(file_path, 'rb') as file:
                file_content = file.read()
            
            logger.info(f"File retrieved locally: {file_path}")
            return True, file_content, None
        except Exception as e:
            error_msg = f"Error retrieving file locally: {e}"
            logger.error(error_msg)
            return False, None, error_msg
    
    def file_exists(self, file_path: str) -> bool:
        """Check if file exists in storage"""
        try:
            if self.is_s3_enabled():
                return self._file_exists_s3(file_path)
            else:
                return default_storage.exists(file_path)
        except Exception as e:
            logger.error(f"Error checking file existence {file_path}: {e}")
            return False
    
    def _file_exists_s3(self, file_path: str) -> bool:
        """Check if file exists in S3"""
        try:
            self.s3_client.head_object(Bucket=self.bucket_name, Key=file_path)
            return True
        except ClientError as e:
            if e.response['Error']['Code'] == '404':
                return False
            else:
                logger.error(f"Error checking S3 file existence: {e}")
                return False
    
    def delete_file(self, file_path: str) -> Tuple[bool, Optional[str]]:
        """
        Delete file from storage
        
        Args:
            file_path: Path to the file to delete
            
        Returns:
            Tuple of (success, error_message)
        """
        try:
            if self.is_s3_enabled():
                return self._delete_from_s3(file_path)
            else:
                return self._delete_locally(file_path)
        except Exception as e:
            error_msg = f"Error deleting file {file_path}: {e}"
            logger.error(error_msg)
            return False, error_msg
    
    def _delete_from_s3(self, file_path: str) -> Tuple[bool, Optional[str]]:
        """Delete file from S3"""
        try:
            self.s3_client.delete_object(Bucket=self.bucket_name, Key=file_path)
            logger.info(f"File deleted from S3: s3://{self.bucket_name}/{file_path}")
            return True, None
        except ClientError as e:
            error_msg = f"AWS S3 error deleting file: {e}"
            logger.error(error_msg)
            return False, error_msg
    
    def _delete_locally(self, file_path: str) -> Tuple[bool, Optional[str]]:
        """Delete file from local filesystem"""
        try:
            if default_storage.exists(file_path):
                default_storage.delete(file_path)
                logger.info(f"File deleted locally: {file_path}")
                return True, None
            else:
                return True, None  # File doesn't exist, consider it as successfully deleted
        except Exception as e:
            error_msg = f"Error deleting file locally: {e}"
            logger.error(error_msg)
            return False, error_msg
    
    def generate_presigned_url(self, file_path: str, expiration: int = 3600) -> Optional[str]:
        """
        Generate a presigned URL for S3 file access
        
        Args:
            file_path: Path to the file
            expiration: URL expiration time in seconds (default 1 hour)
            
        Returns:
            Presigned URL or None if not using S3
        """
        if not self.is_s3_enabled():
            return None
        
        try:
            url = self.s3_client.generate_presigned_url(
                'get_object',
                Params={'Bucket': self.bucket_name, 'Key': file_path},
                ExpiresIn=expiration
            )
            logger.info(f"Generated presigned URL for: {file_path}")
            return url
        except ClientError as e:
            logger.error(f"Error generating presigned URL: {e}")
            return None
    
    def get_file_metadata(self, file_path: str) -> Dict[str, Any]:
        """
        Get file metadata
        
        Args:
            file_path: Path to the file
            
        Returns:
            Dictionary containing file metadata
        """
        metadata = {
            'exists': False,
            'size': 0,
            'last_modified': None,
            'storage_type': 's3' if self.is_s3_enabled() else 'local'
        }
        
        try:
            if self.is_s3_enabled():
                response = self.s3_client.head_object(Bucket=self.bucket_name, Key=file_path)
                metadata.update({
                    'exists': True,
                    'size': response.get('ContentLength', 0),
                    'last_modified': response.get('LastModified'),
                    'content_type': response.get('ContentType'),
                    'etag': response.get('ETag'),
                    'metadata': response.get('Metadata', {})
                })
            else:
                if default_storage.exists(file_path):
                    metadata.update({
                        'exists': True,
                        'size': default_storage.size(file_path),
                        'last_modified': default_storage.get_modified_time(file_path)
                    })
        except Exception as e:
            logger.error(f"Error getting file metadata for {file_path}: {e}")
        
        return metadata


# Create a singleton instance
s3_service = S3Service()
