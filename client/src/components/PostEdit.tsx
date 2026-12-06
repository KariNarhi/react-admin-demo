import { Edit, SimpleForm, TextInput, DateInput, required } from "react-admin";
import type { Post } from "../types";
import { useTranslation } from 'react-i18next'

const PostEdit = () => {
  const { t } = useTranslation()
  return (
    <Edit<Post> title={t('editPost', 'Edit Post')}>
      <SimpleForm>
        <TextInput readOnly source="id" />
        <TextInput source="title" validate={required()} />
        <TextInput multiline source="body" />
        <DateInput label={t('published', 'Published')} source="publishedAt" />
      </SimpleForm>
    </Edit>
  );
};

export default PostEdit;
